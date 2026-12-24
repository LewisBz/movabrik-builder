// Takes the place of server-probe in the browser bundle (see next.config.ts): there the error boundary does the work,
// and react-dom/server is not downloaded.
export function rendersOnServer(): boolean {
  return true;
}
