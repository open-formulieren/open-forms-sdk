import {FormioForm, LoadingIndicator} from '@open-formulieren/formio-renderer';
import type {FormStateRef} from '@open-formulieren/formio-renderer/components/FormioForm.js';
import type {AnyComponentSchema, JSONObject} from '@open-formulieren/types';
import isEqual from 'fast-deep-equal';
import {useCallback, useEffect, useRef, useState} from 'react';
import {FormattedMessage} from 'react-intl';
import {useNavigate, useNavigation} from 'react-router';

import {get} from '@/api';
import {useDebugContext} from '@/components/AppDebug';
import {CardTitle} from '@/components/Card';
import ErrorMessage from '@/components/Errors/ErrorMessage';
import FormContainer from '@/components/FormContainer';
import {LiteralsProvider} from '@/components/Literal';
import PreviousLink from '@/components/PreviousLink';
import {assertSubmission, useSubmissionContext} from '@/components/SubmissionProvider';
import FormStepSaveModal from '@/components/modals/FormStepSaveModal';
import {type SubmissionStep, saveStepData} from '@/data/submission-steps';
import type {Submission} from '@/data/submissions';
import {ValidationError} from '@/errors';
import {IsFormDesigner} from '@/headers';
import useFormContext from '@/hooks/useFormContext';
import {useSession} from '@/hooks/useSession';
import {useThrottledCallback} from '@/hooks/useThrottle';
import useTitle from '@/hooks/useTitle';

import AddressAutoFillObservers from './AddressAutoFillObservers';
import FormStepHelpDialog from './FormStepHelpDialog';
import FormStepNavigation from './FormStepNavigation';
import FormStepTopNav from './FormStepTopNav';
import Progress from './Progress';
import {
  useCheckBackendStepLogic,
  useFormioFormConfigurationParameters,
  useLoadStep,
  useResolveStepUrl,
} from './hooks';
import {evaluateBackendRules} from './logic';
import {StepState} from './utils';

/**
 * Route component for a single step in the form.
 *
 * The core functionality is:
 *   - rendering the Formio definition specified from the backend
 *   - reacting to user input changes by firing backend logic check calls
 *   - submitting the user input to the server and proceed to the next step
 */
const FormStepNewRenderer: React.FC = () => {
  const {state: navigationState} = useNavigation();
  const {sendPing} = useSession();
  const navigate = useNavigate();
  const form = useFormContext();
  const {
    setStepValues: setDebugStepValues,
    setRequiresBackendLogic: setDebugRequiresBackendLogic,
    setLogicRules: setDebugLogicRules,
  } = useDebugContext();
  const {submission, onSubmissionObtained, onDestroySession} = useSubmissionContext();
  assertSubmission(submission);

  const [stepSaveModalOpen, setStepSaveModalOpen] = useState<boolean>(false);

  const [components, setComponents] = useState<AnyComponentSchema[]>([]);
  const [stepSubmissionAllowed, setStepSubmissionAllowed] = useState<boolean>(true);
  const formRef = useRef<FormStateRef>(null);
  // keep track of the current values in a mutable ref to avoid re-renders when values
  // change, which take time and can produce 'lag'. We typically only need to read the
  // values in callbacks at this component level (in the tree), while the `FormioForm`
  // component itself is responsible for managing the state.
  const valuesRef = useRef<JSONObject | null>(null);
  const onStepLoaded = useCallback(
    (step: SubmissionStep) => {
      valuesRef.current = step.data;
      setComponents(step.configuration.components);
      setStepSubmissionAllowed(step.canSubmit);
      setDebugStepValues(step.data, true);
      setDebugRequiresBackendLogic(step.requireBackendLogicEvaluation);
      setDebugLogicRules(step.logicRules);
    },
    [setDebugStepValues, setDebugRequiresBackendLogic, setDebugLogicRules]
  );

  const {formStep, submissionStep: sparseStep} = useResolveStepUrl(form, submission);
  useTitle(formStep.formDefinition, form.name);
  const state = useLoadStep(sparseStep.url, onStepLoaded);

  const configParams = useFormioFormConfigurationParameters();

  // After sending the ping message, wait 1 minute before sending the next
  const sendThrottledPing = useThrottledCallback(sendPing, 60 * 1000);

  /**
   * Process the logic check result.
   *
   * The updated components from the logic check result (new) form configuration is
   * compared (deep-equality) against the current components/form definition in the
   * state. Only if there are differences is the state updated, which drives updating
   * the rendered form via `FormioForm`.
   *
   * Similarly, the backend replies only with a diff of data to update, so we only need
   * to update the values if there's actually any work to do.
   */
  const onLogicCheckResult = (
    updatedSubmission: Submission,
    updatedStep: SubmissionStep,
    errorsToClear: string[] = []
  ) => {
    onSubmissionObtained(updatedSubmission);
    // update the components that may be updated by backend logic
    const newComponents = updatedStep.configuration.components;
    if (!isEqual(newComponents, components)) {
      setComponents(newComponents);
    }

    // update the step submission allowed state, which may be updated by backend logic
    if (stepSubmissionAllowed !== updatedStep.canSubmit) {
      setStepSubmissionAllowed(updatedStep.canSubmit);
    }

    const updatedValues = updatedStep.data;
    if (updatedValues && Object.keys(updatedValues).length) {
      formRef.current?.updateValues(updatedValues);
    }

    if (errorsToClear.length) {
      const errorsObj: Record<string, undefined> = Object.fromEntries(
        errorsToClear.map(key => [key, undefined])
      );
      formRef.current?.updateErrors(errorsObj);
    }
  };
  const {
    scheduleLogicCheck,
    inProgress: logicCheckInProgress,
    isScheduled: logicCheckIsScheduled,
  } = useCheckBackendStepLogic(sparseStep.url, valuesRef, onLogicCheckResult);

  if (state.error) throw state.error;
  const step = state.value;

  const isLoading = state.loading || navigationState !== 'idle';

  // check our current position in the form
  const stepState = new StepState(form, submission, formStep);
  const {previousTo, isLastStep} = stepState;

  // only opt-in to the new client-side evaluation if:
  // 1. the feature flag on the form is enabled (form-designer has opted in)
  // 2. no logic rules require evaluation on the backend
  // 3. the `requireBackendLogicEvaluation` flag is actually present - absence means
  //    that an outdated API version is being used
  //
  // When frontend logic is enabled, the step state will not be refreshed and these
  // references will effectively be stable and won't trigger re-renders.
  const rules = step?.logicRules ?? [];
  const requireBackendEvaluation = step?.requireBackendLogicEvaluation ?? true;

  // Schedule logic check when step is loaded
  useEffect(() => {
    if (step === undefined) return;
    if (requireBackendEvaluation) {
      scheduleLogicCheck();
    } else {
      evaluateBackendRules({
        submission,
        step: step,
        rules,
        inputData: valuesRef.current ?? {},
        components: step.defaultConfiguration?.components ?? [],
        onLogicCheckResult,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  // Form designers are allowed to navigate between all steps, so don't show an error for them.
  // Otherwise, look up the applicability of the step in the submission.
  // If the nested step could not be found, assume it's applicable and render it normally.
  const showNonApplicableStepError =
    !IsFormDesigner.getValue() &&
    !(submission.steps.find(s => s.id === step?.formStepUuid)?.isApplicable ?? true);

  return (
    <LiteralsProvider literals={formStep.literals}>
      <FormContainer mobileHeaderHidden>
        <FormStepTopNav>
          <PreviousLink to={previousTo} position="start" />
          {form.helpDialog?.content && (
            <FormStepHelpDialog
              content={form.helpDialog.content}
              image={form.helpDialog.image ?? ''}
            />
          )}
        </FormStepTopNav>

        <Progress form={form} submission={submission} currentStep={sparseStep} />
        <CardTitle title={sparseStep.name} padded />

        {isLoading && <LoadingIndicator position="center" />}

        {!isLoading && showNonApplicableStepError && (
          <ErrorMessage noScrollIntoView>
            <FormattedMessage
              description="Step not applicable error message"
              defaultMessage="This step is not applicable and can therefore not be filled in."
            />
          </ErrorMessage>
        )}

        {!isLoading && !showNonApplicableStepError && (
          <FormioForm
            ref={formRef}
            components={components}
            values={step!.data ?? undefined}
            onChange={values => {
              valuesRef.current = values;
              if (requireBackendEvaluation) {
                scheduleLogicCheck();
              } else {
                if (!step) throw new Error('Step must be resolved.');
                evaluateBackendRules({
                  submission,
                  step: step,
                  rules,
                  inputData: values,
                  components: step.defaultConfiguration?.components ?? [],
                  onLogicCheckResult,
                });
              }
              sendThrottledPing();
              setDebugStepValues(values, false);
            }}
            onSubmit={async values => {
              try {
                await saveStepData(sparseStep.url, values);
              } catch (error: unknown) {
                // rethrow what we can't handle
                if (!(error instanceof ValidationError)) {
                  throw error;
                }

                const {initialErrors: serverErrors} = error.asFormikProps();
                formRef.current?.updateErrors(serverErrors);
                return;
              }

              // refresh the submission
              const updatedSubmission = (await get<Submission>(submission.url))!;
              onSubmissionObtained(updatedSubmission);

              // we must use the refreshed submission to get the update applicable states
              const {nextTo} = new StepState(form, updatedSubmission, formStep);
              navigate(nextTo);
            }}
            requiredFieldsWithAsterisk={form.requiredFieldsWithAsterisk}
            {...configParams}
          >
            <AddressAutoFillObservers components={components} />
            <FormStepNavigation
              submissionAllowed={submission.submissionAllowed}
              isLastStep={isLastStep}
              isCheckingLogic={logicCheckInProgress}
              logicCheckIsScheduled={logicCheckIsScheduled}
              stepSubmissionAllowed={stepSubmissionAllowed}
              onFormSave={
                form.suspensionAllowed
                  ? event => {
                      event.preventDefault();
                      setStepSaveModalOpen(true);
                    }
                  : undefined
              }
              previousPage={previousTo}
              isAuthenticated={submission.isAuthenticated}
              onDestroySession={onDestroySession}
            />
          </FormioForm>
        )}
      </FormContainer>

      <FormStepSaveModal
        isOpen={stepSaveModalOpen}
        closeModal={() => setStepSaveModalOpen(false)}
        onSaveConfirm={async () => {
          const values = valuesRef.current;
          if (values === null) throw new Error('Cannot save non-existent values');
          // XXX: check what happens if invalidly shaped data is submitted during save!
          await saveStepData(sparseStep.url, values, true);
        }}
        onSessionDestroyed={onDestroySession}
        suspendFormUrl={`${submission.url}/_suspend`}
        suspendFormUrlLifetime={form.resumeLinkLifetime}
      />
    </LiteralsProvider>
  );
};

export default FormStepNewRenderer;
