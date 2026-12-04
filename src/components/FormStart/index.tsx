import {LoadingIndicator} from '@open-formulieren/formio-renderer';
import {FormProductDetails} from 'components/FormProductDetails';
import {useQueryState} from 'nuqs';
import {useCallback, useContext, useRef} from 'react';
import {FormattedMessage} from 'react-intl';
import {useNavigate} from 'react-router';
import {useAsync} from 'react-use';

import {ConfigContext} from '@/Context';
import Card from '@/components/Card';
import FormMaximumSubmissionsError from '@/components/Errors/FormMaximumSubmissionsError';
import ExistingSubmissionOptions from '@/components/ExistingSubmissionOptions';
import FormContainer from '@/components/FormContainer';
import {LiteralsProvider} from '@/components/Literal';
import LoginOptions, {type OnFormStartOptions} from '@/components/LoginOptions';
import MaintenanceMode from '@/components/MaintenanceMode';
import RichText from '@/components/RichText';
import {useSubmissionContext} from '@/components/SubmissionProvider';
import {AuthenticationError, useDetectAuthErrorMessage} from '@/components/auth';
import AuthenticationOutage, {
  useDetectAuthenticationOutage,
} from '@/components/auth/AuthenticationOutage';
import {INITIAL_DATA_PARAM} from '@/components/constants';
import {createSubmission} from '@/data/submissions';
import {UnprocessableEntity} from '@/errors';
import {IsFormDesigner} from '@/headers';
import useFormContext from '@/hooks/useFormContext';
import useStartSubmission from '@/hooks/useStartSubmission';
import useTitle from '@/hooks/useTitle';

/**
 * Form start screen.
 *
 * This is shown when the form is initially loaded and provides the explicit user
 * action to start the form, or present the login button (DigiD, eHerkenning...)
 */
const FormStart: React.FC = () => {
  const {baseUrl, clientBaseUrl} = useContext(ConfigContext);
  const [initialDataReference] = useQueryState(INITIAL_DATA_PARAM);
  const navigate = useNavigate();

  const form = useFormContext();
  const {submission, onSubmissionObtained, onDestroySession} = useSubmissionContext();

  const hasActiveSubmission = !!submission;
  const isAuthenticated = hasActiveSubmission && submission.isAuthenticated;
  // If there is no active submission, only show the login options if the submission limit has not
  // been reached.
  const showLoginOptions = !hasActiveSubmission && !form.submissionLimitReached;

  const doStart = useStartSubmission();
  const outagePluginId = useDetectAuthenticationOutage();
  const authError = useDetectAuthErrorMessage();
  const hasAuthErrors = !!outagePluginId || !!authError;

  const onFormStartCalledRef = useRef<boolean>(false);

  useTitle(form.name);

  const nextPageUrl: string =
    form.helpCalloutPage.content && form.helpCalloutPage.display === 'after_start_page'
      ? '/hulp'
      : `/stap/${form.steps[0].slug}`;

  /**
   * Callback invoked when a form submission must be started.
   *
   * It can be triggered by an HTML form submission for anonymous submissions, or
   * automatically because of a magical parameter being present in the URL query params.
   *
   * It must be wrapped in useCallback, since onFormStart is passed as a dependency to
   * useAsync.
   *
   * @return {Promise<Void>} Triggers side effects and state updates.
   */
  const onFormStart = useCallback(
    async (options: OnFormStartOptions = {}) => {
      const {isAnonymous = false} = options;
      if (submission !== null) throw new Error('There already is a submission!');

      const newSubmission = await createSubmission(
        baseUrl,
        form,
        clientBaseUrl,
        null,
        initialDataReference ?? '',
        isAnonymous
      );

      onSubmissionObtained(newSubmission);
      // No need to preserve query parameters, because the submission was already created.
      navigate(nextPageUrl);
    },
    [
      submission,
      baseUrl,
      form,
      clientBaseUrl,
      initialDataReference,
      onSubmissionObtained,
      navigate,
      nextPageUrl,
    ]
  );

  const {error} = useAsync(async () => {
    // if it's already called, do not call it again as this creates 'infinite' cycles.
    // This component is re-mounted/re-rendered because of parent component state changes,
    // while the start marker is still in the querystring. Therefore, once we have called
    // the callback, we keep track of this call being done so that it's invoked only once.
    // See https://github.com/open-formulieren/open-forms/issues/1174
    if (onFormStartCalledRef.current) {
      return;
    }

    if (doStart && !hasAuthErrors) {
      onFormStartCalledRef.current = true;
      await onFormStart();
    }
  }, [doStart, hasAuthErrors, onFormStart]);
  if (error) throw error;

  // do not re-render the login options while we're redirecting
  if (doStart && !hasAuthErrors) {
    return (
      <Card>
        <LoadingIndicator position="center" />
      </Card>
    );
  }

  if (!form.active) {
    throw new UnprocessableEntity('Unprocessable Entity', 422, 'Form not active', 'form-inactive');
  }

  const userIsFormDesigner = IsFormDesigner.getValue();
  if (!userIsFormDesigner && form.maintenanceMode) {
    return <MaintenanceMode />;
  }

  if (outagePluginId) {
    const loginOption = form.loginOptions.find(option => option.identifier === outagePluginId);
    if (!loginOption) throw new Error('Unknown login plugin identifier');
    return (
      <FormContainer
        title={
          <FormattedMessage
            description="Form start outage title"
            defaultMessage="Problem - {formName}"
            values={{formName: form.name}}
          />
        }
      >
        <AuthenticationOutage loginOption={loginOption} />
      </FormContainer>
    );
  }

  const extraNextParams: Record<string, string> = initialDataReference
    ? {initial_data_reference: initialDataReference}
    : {};

  return (
    <LiteralsProvider literals={form.literals}>
      <FormContainer>
        {form.submissionLimitReached && <FormMaximumSubmissionsError />}
        {userIsFormDesigner && form.maintenanceMode && <MaintenanceMode asToast />}

        {authError && <AuthenticationError parameter={authError[0]} errorCode={authError[1]} />}

        {form.explanationTemplate && <RichText content={form.explanationTemplate} />}

        {form.showProductDetails && <FormProductDetails />}
        {hasActiveSubmission && (
          <ExistingSubmissionOptions
            nextPageUrl={nextPageUrl}
            onDestroySession={onDestroySession}
            isAuthenticated={isAuthenticated}
          />
        )}

        {showLoginOptions && (
          <LoginOptions
            // if cosign allows links in emails, we don't need to display the cosign
            // login options, so strip them out
            form={form.cosignHasLinkInEmail ? {...form, cosignLoginOptions: []} : form}
            onFormStart={onFormStart}
            extraNextParams={extraNextParams}
          />
        )}
      </FormContainer>
    </LiteralsProvider>
  );
};

export default FormStart;
