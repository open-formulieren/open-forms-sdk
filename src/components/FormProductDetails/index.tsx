import {LoadingIndicator} from '@open-formulieren/formio-renderer';
import {useContext} from 'react';
import useAsync from 'react-use/esm/useAsync';

import {ConfigContext} from '@/Context';
import {get} from '@/api';
import RichText from '@/components/RichText';
import useFormContext from '@/hooks/useFormContext';

export interface FormProductDetailsProps {
  name: string;
  content: string;
}

/**
 * The form product's content.
 *
 * When a form defines a local product the name and the information are shown. For external
 * products we retrieve the name and the content from the API resource.
 */
export const FormProductDetails: React.FC = () => {
  const {baseUrl} = useContext(ConfigContext);
  const form = useFormContext();

  const {
    loading,
    value: productDetails,
    error,
  } = useAsync(async () => {
    return await get<FormProductDetailsProps>(`${baseUrl}forms/${form.uuid}/product-details`);
  }, [baseUrl, form.uuid]);
  if (error) throw error;

  return (
    <>
      {loading && <LoadingIndicator position="center" />}
      {productDetails?.name}
      {productDetails?.content && <RichText content={productDetails.content} />}
    </>
  );
};
