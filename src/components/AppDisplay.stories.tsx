import type {Meta, StoryObj} from '@storybook/react-vite';

import AppDisplay from './AppDisplay';

export default {
  title: 'Composites / App display',
  component: AppDisplay,
  argTypes: {
    appDebug: {control: 'boolean'},
  },
} satisfies Meta<typeof AppDisplay>;

type Story = StoryObj<typeof AppDisplay>;

const SpacedDiv: React.FC<React.PropsWithChildren> = ({children}) => (
  <div
    style={{
      background: 'white',
      padding: '1em',
      inlineSize: '100%',
      border: 'solid 1px #999',
      boxSizing: 'border-box',
      textAlign: 'center',
    }}
  >
    {children}
  </div>
);

export const Default: Story = {
  render: ({appDebug}) => (
    <AppDisplay
      languageSwitcher={
        <div
          style={{border: 'solid 1px #999', display: 'flex', justifyContent: 'center', flexGrow: 1}}
        >
          {'<Language switcher>'}
        </div>
      }
      appDebug={appDebug && <SpacedDiv>{'<App debug>'}</SpacedDiv>}
    >
      <SpacedDiv>{'<Router>'}</SpacedDiv>
    </AppDisplay>
  ),
  args: {
    appDebug: false,
  },
  argTypes: {
    router: {table: {disable: true}},
    languageSwitcher: {table: {disable: true}},
  },
};
