jest.mock('@react-native-community/netinfo', () => ({
  fetch: jest.fn(() =>
    Promise.resolve({ isConnected: false, isInternetReachable: false }),
  ),
  addEventListener: jest.fn(() => jest.fn()),
}));

jest.mock('@op-engineering/op-sqlite', () => ({
  open: jest.fn(() => ({
    execute: jest.fn(() => Promise.resolve({ rows: [], rowsAffected: 0 })),
    executeBatch: jest.fn(() => Promise.resolve({ rowsAffected: 0 })),
    transaction: jest.fn(async (fn: (tx: unknown) => Promise<void>) =>
      fn({
        execute: jest.fn(() => Promise.resolve({ rows: [], rowsAffected: 0 })),
      }),
    ),
  })),
}));

jest.mock('react-native-screens', () => {
  const actual = jest.requireActual('react-native-screens');
  return {
    ...actual,
    enableScreens: jest.fn(),
  };
});

jest.mock('react-native-gesture-handler', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    GestureHandlerRootView: ({
      children,
      ...props
    }: {
      children: unknown;
    }) => React.createElement(View, props, children),
  };
});

jest.mock('@gorhom/bottom-sheet', () => {
  const React = require('react');
  const { FlatList, View } = require('react-native');
  const BottomSheetModal = React.forwardRef(
    (
      { children }: { children: unknown },
      ref: React.Ref<{ present: () => void; dismiss: () => void }>,
    ) => {
      React.useImperativeHandle(ref, () => ({
        present: jest.fn(),
        dismiss: jest.fn(),
      }));
      return React.createElement(View, null, children);
    },
  );
  return {
    BottomSheetModalProvider: ({ children }: { children: unknown }) =>
      React.createElement(View, null, children),
    BottomSheetModal,
    BottomSheetBackdrop: () => null,
    BottomSheetFlatList: FlatList,
  };
});

jest.mock('react-native-svg', () => {
  const React = require('react');
  const { View } = require('react-native');
  const MockSvg = (props: Record<string, unknown>) =>
    React.createElement(View, props, props.children);
  return {
    __esModule: true,
    default: MockSvg,
    Svg: MockSvg,
    Path: MockSvg,
    Circle: MockSvg,
    Rect: MockSvg,
    Line: MockSvg,
    Polyline: MockSvg,
    Polygon: MockSvg,
    G: MockSvg,
  };
});

(globalThis as { fetch?: unknown }).fetch = jest.fn(() =>
  Promise.resolve({
    ok: false,
    status: 503,
    json: async () => ({}),
  }),
);
