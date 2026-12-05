import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import App from '../../App';

describe('App integration smoke test', () => {
  it('renders root navigation and error boundaries without crashing', async () => {
    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(<App />);
    });
    expect(tree?.toJSON()).not.toBeNull();
    await ReactTestRenderer.act(async () => {
      tree?.unmount();
    });
  });
});
