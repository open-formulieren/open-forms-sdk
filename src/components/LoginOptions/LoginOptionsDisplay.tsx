import {Heading, Paragraph} from '@utrecht/component-library-react';
import {FormattedMessage} from 'react-intl';

import type {FormLoginOption} from '@/data/forms';
import {getBEMClassName} from '@/utils';

import LoginButton from './LoginButton';

export interface FormattedLoginOption {
  identifier: string;
  label: React.ReactNode;
  url?: string;
  logo?: FormLoginOption['logo'];
  isForGemachtigde?: boolean;
}

export interface LoginOptionsDisplayProps {
  loginAsYourselfOptions: FormattedLoginOption[];
  loginAsGemachtigdeOptions: FormattedLoginOption[];
  cosignLoginOptions?: FormattedLoginOption[];
  isolateCosignOptions?: boolean;
  disableLoginOptions?: boolean;
}

const LoginOptionsDisplay: React.FC<LoginOptionsDisplayProps> = ({
  loginAsYourselfOptions,
  loginAsGemachtigdeOptions,
  cosignLoginOptions = [],
  isolateCosignOptions = true,
  disableLoginOptions = false,
}) => (
  <div className={getBEMClassName('login-options')}>
    {loginAsYourselfOptions.length > 0 && (
      <div className={getBEMClassName('login-options__list')}>
        {loginAsYourselfOptions.map(option => (
          <LoginButton key={option.identifier} option={option} isDisabled={disableLoginOptions} />
        ))}
      </div>
    )}
    {loginAsGemachtigdeOptions.length > 0 && (
      <>
        <Heading level={2} className="openforms-login-options__caption">
          <FormattedMessage
            description="Log in on behalf of someone else title"
            defaultMessage="Log in on behalf of someone else"
          />
        </Heading>

        <div className={getBEMClassName('login-options__list')}>
          {loginAsGemachtigdeOptions.map(option => (
            <LoginButton key={option.identifier} option={option} isDisabled={disableLoginOptions} />
          ))}
        </div>
      </>
    )}
    {cosignLoginOptions.length > 0 && (
      <div className={isolateCosignOptions ? getBEMClassName('login-options__cosign') : undefined}>
        {isolateCosignOptions && (
          <>
            <Heading level={2} className="openforms-login-options__caption">
              <FormattedMessage
                description="Log in to co-sign the form title"
                defaultMessage="Log in to co-sign the form"
              />
            </Heading>
            <Paragraph>
              <FormattedMessage
                description="Cosign start explanation message"
                defaultMessage={`Did you receive an email with a request to cosign?
                Start the cosigning by logging in.`}
              />
            </Paragraph>
          </>
        )}

        <div className={getBEMClassName('login-options__list')}>
          {cosignLoginOptions.map(option => (
            <LoginButton key={option.identifier} option={option} isDisabled={disableLoginOptions} />
          ))}
        </div>
      </div>
    )}
  </div>
);

export default LoginOptionsDisplay;
