"use client";

import { useId, useRef, useState } from "react";
import { Button, PlusIcon } from "@/components/ui";
import { describeError } from "@/config/errors";
import { MAX_PHOTOS_PER_STORE, isPhotoId, type AssetRef, type StorefrontGateway } from "@/contract";
import { AssetImage } from "@/features/assets";
import { ChoiceGroup } from "@/features/builder/choice-group";
import { useGatewayAction, useGatewayQuery } from "@/features/gateway/hooks";
import { useCopy, useLanguage } from "@/i18n/language-context";
import { PHOTOS_COPY } from "./photos-copy";
import { preparePhoto } from "./prepare-photo";

export interface PhotoLibraryProps {
  readonly storeId: string;
  readonly value: AssetRef | null;
  readonly onChange: (assetId: AssetRef) => void;
  readonly disabled?: boolean;
}

// The photos of the store, to choose one or add another. A photo that was just added is chosen at once.
export function PhotoLibrary({ storeId, value, onChange, disabled = false }: PhotoLibraryProps) {
  const copy = useCopy(PHOTOS_COPY);
  const language = useLanguage();
  const input = useRef<HTMLInputElement>(null);
  const hintId = useId();
  const [problem, setProblem] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const query = useGatewayQuery(`photos:${storeId}`, (client: StorefrontGateway) => client.listPhotos(storeId));
  const upload = useGatewayAction((client: StorefrontGateway, image: Blob) => client.uploadPhoto({ storeId, image }));
  const photos = query.data ?? [];

  async function add(file: File) {
    setProblem(null);
    setPreparing(true);
    const image = await preparePhoto(file).finally(() => setPreparing(false));
    if (!image) return setProblem(copy.notAPicture);
    const result = await upload.run(image);
    if (result.ok) {
      query.retry();
      onChange(result.data.id);
    } else if (result.error.code === "VALIDATION") setProblem(copy.notAPicture);
    else if (result.error.code === "CONFLICT") setProblem(copy.full(MAX_PHOTOS_PER_STORE));
    else {
      const { title, action } = describeError(result.error, language);
      setProblem(`${title}. ${action}`);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium text-fg" aria-hidden="true">
          {copy.title}
        </p>
        <Button
          size="sm"
          variant="secondary"
          icon={<PlusIcon />}
          loading={preparing || upload.pending}
          disabled={disabled}
          aria-describedby={hintId}
          onClick={() => input.current?.click()}
        >
          {copy.upload}
        </Button>
        <input
          ref={input}
          type="file"
          accept="image/*"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            // Emptied, so the same file can be chosen again after a failure.
            event.target.value = "";
            if (file) void add(file);
          }}
        />
      </div>
      <p id={hintId} className="text-xs text-fg-muted">
        {copy.hint}
      </p>
      {problem ? (
        <p role="alert" className="text-sm text-danger-text">
          {problem}
        </p>
      ) : null}
      {query.status === "error" ? (
        <p className="flex flex-wrap items-center gap-2 text-sm text-fg-muted">
          {copy.loadFailed}
          <Button size="sm" variant="ghost" onClick={query.retry}>
            {copy.tryAgain}
          </Button>
        </p>
      ) : null}
      {query.status === "success" && photos.length === 0 ? <p className="text-sm text-fg-muted">{copy.none}</p> : null}
      {photos.length > 0 ? (
        <div className="max-h-72 overflow-y-auto p-px pr-1">
          <ChoiceGroup<AssetRef | "">
            label={copy.title}
            columns={3}
            value={value !== null && isPhotoId(value) ? value : ""}
            disabled={disabled}
            onChange={(photoId) => {
              if (photoId !== "") onChange(photoId);
            }}
            options={photos.map((photo, index) => ({
              value: photo.id,
              label: <span className="text-xs">{copy.photo(photos.length - index)}</span>,
              // Decorative: the number beside it is the name of the option.
              sample: <AssetImage assetId={photo.id} sizes="160px" decorative aspectRatio="1 / 1" className="w-full rounded-control" />,
            }))}
          />
        </div>
      ) : null}
    </div>
  );
}
