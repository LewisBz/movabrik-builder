import { act, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FIXTURES, MOCK_STORAGE_KEY } from "@/mocks/fixtures";
import { createMemoryStorage } from "@/mocks/gateway-mock";
import { GatewayProvider, useGateway } from "./provider";
import { useGatewayQuery } from "./hooks";

function Store({ slug }: { readonly slug: string }) {
  const query = useGatewayQuery(slug, (gateway) => gateway.getPublishedStore(slug));
  if (query.status === "loading") return <p>loading</p>;
  if (query.status === "error") return <p>error {query.error?.code}</p>;
  return <p>name {query.data?.store.name}</p>;
}

describe("GatewayProvider with the simulated browser adapter", () => {
  it("serves fixture data with no latency when the latency option is 0", async () => {
    render(
      <GatewayProvider latencyMs={0} storage={createMemoryStorage()}>
        <Store slug="casa-esencia" />
      </GatewayProvider>,
    );
    expect(await screen.findByText(`name ${FIXTURES.stores[0]?.store.name}`)).toBeInTheDocument();
  });


  it("keeps its state in the storage it was given", async () => {
    const storage = createMemoryStorage();
    function Probe() {
      const gateway = useGateway();
      return (
        <button onClick={() => void gateway.signOut()} type="button">
          sign out
        </button>
      );
    }
    render(
      <GatewayProvider latencyMs={0} storage={storage}>
        <Probe />
      </GatewayProvider>,
    );
    await act(async () => screen.getByRole("button").click());
    await waitFor(() => expect(storage.getItem(MOCK_STORAGE_KEY)).not.toBeNull());
  });

});
