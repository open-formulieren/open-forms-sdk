import {render, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {NuqsTestingAdapter} from 'nuqs/adapters/testing';
import {IntlProvider} from 'react-intl';
import {RouterProvider, createMemoryRouter} from 'react-router';
import {afterEach, beforeEach, expect, test} from 'vitest';

import {ConfigContext, FormContext} from '@/Context';
import {BASE_URL, buildForm, mockAnalyticsToolConfigGet} from '@/api-mocks';
import mswServer from '@/api-mocks/msw-server';
import {
  buildSubmission,
  buildSubmissionStep,
  mockSubmissionCheckLogicPost,
  mockSubmissionGet,
  mockSubmissionPost,
  mockSubmissionStepGet,
} from '@/api-mocks/submissions';
import FormDisplay from '@/components/FormDisplay';
import type {Form} from '@/data/forms';
import messagesEN from '@/i18n/compiled/en.json';
import routes, {FUTURE_FLAGS} from '@/routes';

beforeEach(() => {
  sessionStorage.clear();
});

afterEach(() => {
  sessionStorage.clear();
});

interface WrapperProps {
  form: Form;
  currentUrl?: string;
  searchParams?: string;
}

const Wrap: React.FC<WrapperProps> = ({form, currentUrl = '/startpagina', searchParams = ''}) => {
  const router = createMemoryRouter(routes, {
    initialEntries: [currentUrl],
    future: FUTURE_FLAGS,
  });

  return (
    <ConfigContext.Provider
      value={{
        baseUrl: BASE_URL,
        clientBaseUrl: 'http://localhost/',
        basePath: '',
        baseTitle: '',
        requiredFieldsWithAsterisk: true,
        debug: false,
      }}
    >
      <IntlProvider locale="en" messages={messagesEN}>
        <FormContext.Provider value={form}>
          <FormDisplay progressIndicator={false}>
            <NuqsTestingAdapter searchParams={searchParams}>
              <RouterProvider router={router} />
            </NuqsTestingAdapter>
          </FormDisplay>
        </FormContext.Provider>
      </IntlProvider>
    </ConfigContext.Provider>
  );
};

// gh-6936 regression
test('Disable next button while waiting for backend logic evaluation', async () => {
  const user = userEvent.setup();
  const formData = buildForm({
    steps: [
      {
        uuid: '9e6eb3c5-e5a4-4abf-b64a-73d3243f2bf5',
        slug: 'step-1',
        formDefinition: 'Step 1',
        index: 0,
        literals: {
          previousText: {resolved: 'Previous', value: ''},
          saveText: {resolved: 'Save', value: ''},
          nextText: {resolved: 'Next', value: ''},
        },
        url: `${BASE_URL}forms/mock/steps/9e6eb3c5-e5a4-4abf-b64a-73d3243f2bf5`,
      },
    ],
  });
  const submission = buildSubmission({
    steps: [
      {
        id: '6ca342af-86c7-451c-a19f-65050b2eee5c',
        name: 'Step 1',
        url: `${BASE_URL}submissions/458b29ae-5baa-4132-a0d7-8c7071b8152a/steps/9e6eb3c5-e5a4-4abf-b64a-73d3243f2bf5`,
        formStep: `${BASE_URL}forms/mock/steps/9e6eb3c5-e5a4-4abf-b64a-73d3243f2bf5`,
        defaultIsApplicable: true,
        isApplicable: true,
        completed: false,
        canSubmit: true,
      },
    ],
  });
  const submissionStep = buildSubmissionStep({
    components: [
      {
        id: 'textfield',
        type: 'textfield',
        key: 'textfield',
        label: 'Textfield',
      },
    ],
    formStepUuid: '9e6eb3c5-e5a4-4abf-b64a-73d3243f2bf5',
    requireBackendLogicEvaluation: true,
    logicRules: [],
  });

  mswServer.use(
    mockAnalyticsToolConfigGet(),
    mockSubmissionPost(submission),
    mockSubmissionGet(submission),
    mockSubmissionStepGet(submissionStep),
    mockSubmissionCheckLogicPost(submission, {...submissionStep, data: {}}, 500)
  );

  render(<Wrap form={formData} />);

  const startButton = await screen.findByRole('button', {name: 'Begin'});
  expect(startButton).toBeVisible();

  // clicking the start button starts the submission and navigates to step 1
  await user.click(startButton);
  expect(await screen.findByRole('heading', {name: 'Step 1'})).toBeVisible();

  const submitButton = await screen.findByRole('button', {name: 'Next'});
  // Sanity check, the Next button starts available.
  await expect(submitButton).toHaveAttribute('aria-disabled', 'false');

  // Schedule a logic check, which will disable the Next button.
  await userEvent.click(screen.getByLabelText('Textfield'));
  await userEvent.keyboard('Hello');
  await waitFor(() => expect(submitButton).toHaveAttribute('aria-disabled', 'true'));

  // Once logic check is actually performed a loader is put in the screen, which will be
  // removed once the logic check resolves. At that point, the Next button is available
  // again.
  expect(await screen.findByRole('status')).toBeVisible();
  await waitFor(() => expect(submitButton).toHaveAttribute('aria-disabled', 'false'));
});
