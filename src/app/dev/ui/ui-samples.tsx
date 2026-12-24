"use client";

import { useState, type ReactNode } from "react";
import {
  AlertIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  BoxIcon,
  ButtonLink,
  Badge,
  Button,
  Card,
  CartIcon,
  Checkbox,
  ChatBubbleIcon,
  CheckIcon,
  ChevronDownIcon,
  ClockIcon,
  CloseIcon,
  ConfirmDialog,
  CopyIcon,
  DesktopIcon,
  Dialog,
  EmptyState,
  ErrorState,
  EyeIcon,
  ExternalLinkIcon,
  Field,
  HeadsetIcon,
  IconButton,
  Input,
  Logo,
  Money,
  MenuIcon,
  Notice,
  PencilIcon,
  PhoneIcon,
  PlusIcon,
  ReceiptIcon,
  ReturnIcon,
  ShieldIcon,
  Select,
  Skeleton,
  SmartphoneIcon,
  SparkleIcon,
  Spinner,
  StarIcon,
  StoreIcon,
  Switch,
  TabPanel,
  Tabs,
  Textarea,
  TrashIcon,
  TruckIcon,
  useToast,
  CashIcon,
} from "@/components/ui";

const icons = [
  ["Arrow up", ArrowUpIcon],
  ["Arrow down", ArrowDownIcon],
  ["Plus", PlusIcon],
  ["Trash", TrashIcon],
  ["Pencil", PencilIcon],
  ["Check", CheckIcon],
  ["Close", CloseIcon],
  ["External link", ExternalLinkIcon],
  ["Copy", CopyIcon],
  ["Eye", EyeIcon],
  ["Phone", PhoneIcon],
  ["Smartphone", SmartphoneIcon],
  ["Desktop", DesktopIcon],
  ["Sparkle", SparkleIcon],
  ["Clock", ClockIcon],
  ["Cart", CartIcon],
  ["Box", BoxIcon],
  ["Receipt", ReceiptIcon],
  ["Store", StoreIcon],
  ["Menu", MenuIcon],
  ["Alert", AlertIcon],
  ["Chevron down", ChevronDownIcon],
  ["Chat", ChatBubbleIcon],
  ["Truck", TruckIcon],
  ["Return", ReturnIcon],
  ["Shield", ShieldIcon],
  ["Star", StarIcon],
  ["Headset", HeadsetIcon],
  ["Cash", CashIcon],
] as const;

const tabItems = [
  { value: "products", label: "Products" },
  { value: "orders", label: "Orders" },
  { value: "settings", label: "Settings", disabled: true },
  { value: "domain", label: "Domain" },
] as const;

function ToastButtons() {
  const toast = useToast();
  return (
    <div className="flex flex-wrap gap-3">
      <Button variant="secondary" onClick={() => toast.show({ tone: "success", title: "Store saved" })}>
        Show success
      </Button>
      <Button
        variant="secondary"
        onClick={() =>
          toast.show({
            tone: "danger",
            title: "Publish failed",
            description: "Check your connection and try again.",
          })
        }
      >
        Show error
      </Button>
      <Button
        variant="secondary"
        onClick={() =>
          toast.show({
            tone: "warning",
            title: "Your catalog was imported, but several products still need a price before customers see them",
            description:
              "Add the missing prices in corner_coffee_catalog_import_2026_12_24_products_without_price_final_version.csv and import it again.",
          })
        }
      >
        Show long message
      </Button>
    </div>
  );
}

function Section({ title, children }: Readonly<{ title: string; children: ReactNode }>) {
  return (
    <section className="flex flex-col gap-6 border-t border-border pt-10">
      <h2 className="font-display text-2xl font-semibold text-fg">{title}</h2>
      {children}
    </section>
  );
}

export function UiSamples() {
  const [renameOpen, setRenameOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [acceptingOrders, setAcceptingOrders] = useState(false);

  return (

      <main id="main" className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-10 sm:px-6">
        <header className="flex flex-col gap-3">
          <Logo />
          <h1 className="font-display text-4xl font-semibold text-fg">Component samples</h1>
          <p className="max-w-prose text-base text-fg-muted">Every component and state, for visual review.</p>
        </header>

        <Section title="Buttons">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-wrap items-center gap-3">
              <Button>Primary</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="danger">Danger</Button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button size="sm">Small</Button>
              <Button size="md">Medium</Button>
              <Button size="lg">Large</Button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button icon={<PlusIcon />}>Add product</Button>
              <Button loading>Publish</Button>
              <Button disabled>Disabled</Button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <IconButton label="Edit product" icon={<PencilIcon />} variant="secondary" />
              <IconButton label="Delete product" icon={<TrashIcon />} variant="danger" />
              <IconButton label="Move up" icon={<ArrowUpIcon />} />
              <ButtonLink href="/" variant="ghost">
                Back to home
              </ButtonLink>
            </div>
          </div>
        </Section>

        <Section title="Fields">
          <div className="grid gap-6 md:grid-cols-2">
            <Field label="Store name" hint="Shown in the header of your store.">
              <Input defaultValue="Corner Coffee" />
            </Field>
            <Field label="Email" required error="Enter an email address, such as name@example.com.">
              <Input type="email" defaultValue="owner@" />
            </Field>
            <Field label="Headline" counter maxLength={60} hint="Keep it short.">
              <Input maxLength={60} defaultValue="Fresh beans, roasted every week" />
            </Field>
            <Field label="Phone" optional hint="Used for WhatsApp orders.">
              <Input type="tel" />
            </Field>
            <Field label="Description" counter maxLength={160} className="md:col-span-2">
              <Textarea maxLength={160} rows={3} />
            </Field>
            <Field label="Currency" required>
              <Select defaultValue="COP">
                <option value="COP">COP</option>
                <option value="USD">USD</option>
                <option value="MXN">MXN</option>
              </Select>
            </Field>
            <div className="flex flex-col gap-6">
              <Checkbox label="Show the store on the public page" hint="You can change this later." />
              <Checkbox label="Accept the store terms" error="You must accept the terms to continue." />
              <Switch label="Send order alerts" hint="Each new order sends a message." defaultChecked />
              <Switch
                label="Accept new orders"
                checked={acceptingOrders}
                onChange={(event) => setAcceptingOrders(event.target.checked)}
              />
            </div>
          </div>
        </Section>

        <Section title="Feedback">
          <div className="grid gap-4 md:grid-cols-2">
            <Notice tone="info" title="Your draft is not published yet.">
              Publish it when you are ready for customers to see it.
            </Notice>
            <Notice tone="success" title="Product added to the catalog." />
            <Notice
              tone="warning"
              title="Some products have no price."
              action={<Button variant="secondary" size="sm">Review prices</Button>}
            >
              Products without a price are hidden from the store.
            </Notice>
            <Notice tone="danger" title="The order could not be placed.">
              Try again. Your cart has not changed.
            </Notice>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge>Draft</Badge>
            <Badge tone="accent">New</Badge>
            <Badge tone="success">Published</Badge>
            <Badge tone="warning">Pending</Badge>
            <Badge tone="danger">Failed</Badge>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <Spinner />
            <div className="flex w-64 flex-col gap-2">
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          </div>
          <Card>
            <p className="text-base text-fg">Card content sits on a surface with a border.</p>
          </Card>
          <div className="grid gap-4 md:grid-cols-2">
            <EmptyState
              headingLevel={3}
              title="No products yet"
              text="Import a catalog or add your first product to start selling."
              action={<Button icon={<PlusIcon />}>Add product</Button>}
            />
            <ErrorState
              headingLevel={3}
              title="We could not load your orders"
              text="Check your connection, then try again."
              onRetry={() => undefined}
            />
          </div>
        </Section>

        <Section title="Dialogs and notifications">
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" onClick={() => setRenameOpen(true)}>
              Open dialog
            </Button>
            <Button variant="danger" onClick={() => setDeleteOpen(true)}>
              Delete revision
            </Button>
          </div>
          <ToastButtons />
          <Dialog
            open={renameOpen}
            title="Rename store"
            description="The new name appears in the header and in search results."
            onClose={() => setRenameOpen(false)}
            footer={
              <>
                <Button variant="secondary" onClick={() => setRenameOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={() => setRenameOpen(false)}>Save name</Button>
              </>
            }
          >
            <Field label="Store name" required>
              <Input defaultValue="Corner Coffee" />
            </Field>
          </Dialog>
          <ConfirmDialog
            open={deleteOpen}
            tone="danger"
            title="Delete this revision?"
            description="This cannot be undone."
            confirmLabel="Delete revision"
            onConfirm={() => setDeleteOpen(false)}
            onCancel={() => setDeleteOpen(false)}
          />
        </Section>

        <Section title="Tabs">
          <Tabs label="Store sections" items={tabItems} defaultValue="products">
            <TabPanel value="products">
              <p className="text-base text-fg">Products in the catalog.</p>
            </TabPanel>
            <TabPanel value="orders">
              <p className="text-base text-fg">Orders placed by customers.</p>
            </TabPanel>
            <TabPanel value="settings">
              <p className="text-base text-fg">Store settings.</p>
            </TabPanel>
            <TabPanel value="domain">
              <p className="text-base text-fg">Store address.</p>
            </TabPanel>
          </Tabs>
        </Section>

        <Section title="Money, logo and surfaces">
          <div className="flex flex-wrap items-baseline gap-8">
            <div className="flex flex-col gap-1">
              <span className="text-sm text-fg-muted">COP, no decimals</span>
              <Money amount={1234500} currency="COP" className="font-display text-3xl font-semibold" />
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-sm text-fg-muted">USD, two decimals</span>
              <Money amount={4999} currency="USD" className="font-display text-3xl font-semibold" />
            </div>
          </div>
          <div className="surface-inverse flex flex-wrap items-center gap-4 rounded-card bg-surface-inverse p-6 text-on-ink">
            <Logo />
            <Button variant="secondary" className="border-on-ink bg-transparent text-on-ink hover:bg-ink-soft">
              Focus me on dark
            </Button>
          </div>
        </Section>

        <Section title="Icons">
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4 md:grid-cols-7">
            {icons.map(([name, Icon]) => (
              <li key={name} className="flex items-center gap-3 text-sm text-fg">
                <Icon className="size-6" />
                <span className="whitespace-nowrap">{name}</span>
              </li>
            ))}
          </ul>
        </Section>
      </main>

  );
}
