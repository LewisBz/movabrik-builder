import { StoreUnavailable } from "./store-view";

// What a visitor sees, with a 404 status, when the server has no published store at this address.
export default function StoreNotFound() {
  return (
    <main id="main" className="flex flex-1 flex-col">
      <StoreUnavailable />
    </main>
  );
}
