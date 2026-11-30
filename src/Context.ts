import React from 'react';

import type {Form} from '@/data/forms';
import type {Submission} from '@/data/submissions';
import type {AuthVisibleParam} from '@/hooks/useQueryParams';
import {DEBUG} from '@/utils';

const FormContext = React.createContext<Form>({
  uuid: '',
  name: '',
  loginRequired: false,
  translationEnabled: false,
  loginOptions: [],
  autoLoginAuthenticationBackend: '',
  paymentRequired: false,
  literals: {
    beginText: {resolved: 'Begin'},
    changeText: {resolved: 'Change'},
    confirmText: {resolved: 'Confirm'},
    previousText: {resolved: 'Previous'},
  },
  slug: '',
  type: 'regular',
  url: '',
  steps: [],
  showProgressIndicator: true,
  showSummaryProgress: false,
  maintenanceMode: false,
  active: true,
  introductionPageContent: '',
  explanationTemplate: '',
  submissionAllowed: 'yes',
  submissionLimitReached: false,
  suspensionAllowed: true,
  sendConfirmationEmail: true,
  displayMainWebsiteLink: true,
  requiredFieldsWithAsterisk: true,
  resumeLinkLifetime: 1,
  hideNonApplicableSteps: false,
  cosignLoginOptions: [],
  cosignHasLinkInEmail: true,
  submissionStatementsConfiguration: [],
  submissionReportDownloadLinkTitle: '',
  appointmentOptions: {supportsMultipleProducts: null},
  communicationPreferencesPortalUrl: '',
  helpCalloutPage: {
    display: 'never',
    content: '',
    image: null,
  },
  showProductDetails: false,
});
FormContext.displayName = 'FormContext';

export interface ConfigContextType {
  baseUrl: string;
  showFormTitle: boolean;
  clientBaseUrl: string;
  basePath: string;
  baseTitle: string;
  /**
   * @deprecated - use FormContext instead
   */
  requiredFieldsWithAsterisk: boolean;
  authVisible?: AuthVisibleParam;
  debug: boolean;
}

const ConfigContext = React.createContext<ConfigContextType>({
  baseUrl: '',
  showFormTitle: true,
  clientBaseUrl: window.location.href,
  basePath: '',
  baseTitle: '',
  requiredFieldsWithAsterisk: true,
  authVisible: '',
  debug: DEBUG,
});
ConfigContext.displayName = 'ConfigContext';

export type LanguageCode = string;

export interface SubmissionContext {
  submission: Submission | null;
}

const SubmissionContext = React.createContext<SubmissionContext>({submission: null});
SubmissionContext.displayName = 'SubmissionContext';

export {FormContext, ConfigContext, SubmissionContext};
