import { createRoot } from 'react-dom/client';
import Panel from './Panel';

export function mountSearch(appId: string, appKey: string, hide: () => void) {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  return {
    render(show: boolean) {
      root.render(<Panel appId={appId} appKey={appKey} hide={hide} show={show} />);
    },
    unmount() {
      root.unmount();
      container.remove();
    },
  };
}
