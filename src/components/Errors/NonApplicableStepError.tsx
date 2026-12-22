import {FormattedMessage} from 'react-intl';

import ErrorMessage from '@/components/Errors/ErrorMessage';
import Link from '@/components/Link';

const NonApplicableStepError: React.FC = () => {
  return (
    <>
      <ErrorMessage noScrollIntoView>
        <FormattedMessage
          description="Step not applicable error message"
          defaultMessage="This step is not applicable, so it cannot be filled in."
        />
      </ErrorMessage>
      <Link to="/">
        <FormattedMessage
          description="return to form start link"
          defaultMessage="Back to form start"
        />
      </Link>
    </>
  );
};

export default NonApplicableStepError;
