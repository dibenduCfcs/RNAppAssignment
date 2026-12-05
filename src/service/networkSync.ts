import NetInfo, { NetInfoState } from '@react-native-community/netinfo';
import { AppState, AppStateStatus } from 'react-native';

export function isNetworkOnline(state: NetInfoState): boolean {
  if (state.isConnected === false) {
    return false;
  }
  if (state.isInternetReachable === false) {
    return false;
  }
  return Boolean(state.isConnected);
}

export function subscribeToConnectivity(
  onStatusChange: (isOnline: boolean, becameOnline: boolean) => void,
): () => void {
  let previousOnline: boolean | null = null;

  const handleState = (state: NetInfoState) => {
    const online = isNetworkOnline(state);
    const becameOnline = previousOnline === false && online;
    previousOnline = online;
    onStatusChange(online, becameOnline);
  };

  void NetInfo.fetch().then(handleState);
  return NetInfo.addEventListener(handleState);
}

export function subscribeToAppForeground(
  onForeground: () => void,
): () => void {
  let lastState: string | null | undefined = AppState.currentState;
  const sub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
    if (
      (lastState === 'background' || lastState === 'inactive') &&
      nextState === 'active'
    ) {
      onForeground();
    }
    lastState = nextState;
  });
  return () => sub.remove();
}
