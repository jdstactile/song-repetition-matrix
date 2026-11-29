'use client';

import { useState, type ReactNode } from 'react';
import { Bold, Italic, Underline } from 'lucide-react';
import {
  Accordion,
  AlertDialog,
  Autocomplete,
  Avatar,
  Button,
  Checkbox,
  CheckboxGroup,
  Collapsible,
  ComboboxField,
  ContextMenu,
  Dialog,
  Drawer,
  Field,
  Fieldset,
  Form,
  Input,
  InputLabel,
  Menu,
  Menubar,
  Meter,
  NavigationMenu,
  NumberField,
  OTPField,
  Popover,
  PreviewCard,
  Progress,
  Radio,
  RadioGroup,
  ScrollArea,
  SelectField,
  Separator,
  Slider,
  Switch,
  Tabs,
  ThemedIcon,
  Toast,
  Toggle,
  ToggleGroup,
  Toolbar,
  Tooltip,
} from '@/components/graphical';
import { LabShell } from '@/components/labs/lab-shell';

// Every JdS System component in one place, each with a working state, so the
// theme can be checked in the browser (keyboard, portals, forms) rather than
// only in source. Everything imports from '@/components/graphical'.

const STAMP_STYLES = ['postal', 'bengali', 'passport', 'globe'];
const COUNTRIES = ['Denmark', 'India', 'Japan', 'Greece', 'Bangladesh', 'Sri Lanka', 'Korea', 'Thailand'];

function Specimen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="lab-stack-s" aria-labelledby={`spec-${title}`}>
      <h2 id={`spec-${title}`} className="lab-heading">
        {title}
      </h2>
      <div className="lab-stack-xs">{children}</div>
    </section>
  );
}

export function ComponentLab() {
  return (
    <LabShell>
      <Toast.Provider>
        <Tooltip.Provider>
          <div className="mx-auto max-w-6xl">
            <header className="lab-stack-xxs">
              <p className="lab-meta">Local only · not reachable in production</p>
              <h1 className="lab-title">Component lab</h1>
              <p className="lab-copy">
                The JdS System on Base UI, set in Galeria and Praktikal. Import from{' '}
                <code className="lab-code">@/components/graphical</code> and wrap the page in{' '}
                <code className="lab-code">LabShell</code>.
              </p>
            </header>

            <div
              className="grid gap-x-[var(--space-xl)] gap-y-[var(--space-xxl)] md:grid-cols-2"
              style={{ marginTop: 'var(--space-xxl)' }}
            >
              <Actions />
              <TextInputs />
              <Choices />
              <Ranges />
              <Pickers />
              <Forms />
              <Disclosure />
              <Overlays />
              <Menus />
              <Navigation />
              <Display />
              <Feedback />
            </div>
          </div>
          <ToastViewport />
        </Tooltip.Provider>
      </Toast.Provider>
    </LabShell>
  );
}

/* ---------------------------------------------------------------- Actions */

function Actions() {
  return (
    <>
      <Specimen title="Button">
        <div className="lab-row">
          <Button variant="primary">Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button variant="primary" disabled>
            Disabled
          </Button>
        </div>
      </Specimen>

      <Specimen title="Toggle · Toggle group · Toolbar">
        <div className="lab-row">
          <Toggle aria-label="Bold">
            <Bold size="1em" aria-hidden />
          </Toggle>
          <ToggleGroup aria-label="Stamp style" defaultValue={['postal']}>
            {STAMP_STYLES.map((s) => (
              <Toggle key={s} value={s}>
                {s}
              </Toggle>
            ))}
          </ToggleGroup>
        </div>
        <Toolbar.Root aria-label="Formatting">
          <Toolbar.Button aria-label="Bold">
            <Bold size="1em" aria-hidden />
          </Toolbar.Button>
          <Toolbar.Button aria-label="Italic">
            <Italic size="1em" aria-hidden />
          </Toolbar.Button>
          <Toolbar.Button aria-label="Underline">
            <Underline size="1em" aria-hidden />
          </Toolbar.Button>
          <Toolbar.Separator />
          <Toolbar.Link href="#spec-Button">Jump to buttons</Toolbar.Link>
        </Toolbar.Root>
      </Specimen>
    </>
  );
}

/* ------------------------------------------------------------ Text inputs */

function TextInputs() {
  return (
    <>
      <Specimen title="Text field · Field">
        <div className="lab-stack-xxs">
          <InputLabel htmlFor="lab-input">Standalone input</InputLabel>
          <Input id="lab-input" placeholder="Hello from Copenhagen" />
        </div>
        <Field.Root>
          <Field.Label>Greeting</Field.Label>
          <Field.Control placeholder="Namaskar" />
          <Field.Description>Shown on the stamp's top arc.</Field.Description>
        </Field.Root>
      </Specimen>

      <Specimen title="Number field · OTP field">
        <NumberField.Root defaultValue={8} min={0} max={42} step={4}>
          <NumberField.Label>Stamps on the spread</NumberField.Label>
          <NumberField.Group>
            <NumberField.Decrement aria-label="Fewer">
              <ThemedIcon name="minus" />
            </NumberField.Decrement>
            <NumberField.Input />
            <NumberField.Increment aria-label="More">
              <ThemedIcon name="plus" />
            </NumberField.Increment>
          </NumberField.Group>
        </NumberField.Root>
        <OTPField.Root length={4} aria-label="Code">
          <OTPField.Input />
          <OTPField.Input />
          <OTPField.Input />
          <OTPField.Input />
        </OTPField.Root>
      </Specimen>
    </>
  );
}

/* ---------------------------------------------------------------- Choices */

function Choices() {
  const [picked, setPicked] = useState<string[]>(['dk']);
  return (
    <>
      <Specimen title="Checkbox · Switch">
        <div className="flex flex-col items-start gap-[var(--space-xs)]">
          <Checkbox.Row>
            <Checkbox.Root defaultChecked />
            <Checkbox.Label>Show font tier</Checkbox.Label>
          </Checkbox.Row>
          <Checkbox.Row>
            <Checkbox.Root indeterminate />
            <Checkbox.Label>Some countries</Checkbox.Label>
          </Checkbox.Row>
          <Switch.Row>
            <Switch.Root defaultChecked />
            <Switch.Label>Ink texture</Switch.Label>
          </Switch.Row>
        </div>
      </Specimen>

      <Specimen title="Checkbox group · Radio group">
        <CheckboxGroup aria-label="Countries" value={picked} onValueChange={setPicked}>
          {[
            ['dk', 'Denmark'],
            ['in', 'India'],
            ['jp', 'Japan'],
          ].map(([v, label]) => (
            <CheckboxGroup.Row key={v}>
              <Checkbox.Root value={v} />
              <CheckboxGroup.Label>{label}</CheckboxGroup.Label>
            </CheckboxGroup.Row>
          ))}
        </CheckboxGroup>
        <RadioGroup aria-label="Blend" defaultValue="screen">
          {['screen', 'normal', 'multiply'].map((v) => (
            <RadioGroup.Row key={v}>
              <Radio.Root value={v}>
                <Radio.Indicator />
              </Radio.Root>
              <RadioGroup.Label>{v}</RadioGroup.Label>
            </RadioGroup.Row>
          ))}
        </RadioGroup>
      </Specimen>
    </>
  );
}

/* ----------------------------------------------------------------- Ranges */

function Ranges() {
  return (
    <Specimen title="Slider · Progress · Meter">
      <Slider.Root defaultValue={62}>
        <Slider.Heading>
          <Slider.Label>Opacity</Slider.Label>
          <Slider.Value />
        </Slider.Heading>
        <Slider.Control>
          <Slider.Track>
            <Slider.Indicator />
            <Slider.Thumb aria-label="Opacity" />
          </Slider.Track>
        </Slider.Control>
      </Slider.Root>
      <Progress.Root value={40}>
        <Progress.Heading>
          <Progress.Label>Uploading hero</Progress.Label>
          <Progress.Value />
        </Progress.Heading>
        <Progress.Track>
          <Progress.Indicator />
        </Progress.Track>
      </Progress.Root>
      <Meter.Root value={72}>
        <Meter.Heading>
          <Meter.Label>Guestbook pages used</Meter.Label>
          <Meter.Value />
        </Meter.Heading>
        <Meter.Track>
          <Meter.Indicator />
        </Meter.Track>
      </Meter.Root>
    </Specimen>
  );
}

/* ---------------------------------------------------------------- Pickers */

function Pickers() {
  return (
    <Specimen title="Select · Combobox · Autocomplete">
      <SelectField
        label="Stamp style"
        defaultValue="postal"
        options={STAMP_STYLES.map((s) => ({ value: s, label: s }))}
      />
      <ComboboxField label="Country" items={COUNTRIES} placeholder="Pick a country" />
      <Autocomplete.Root items={COUNTRIES}>
        <Autocomplete.Label>Search countries</Autocomplete.Label>
        <Autocomplete.Input placeholder="Type to filter" />
        <Autocomplete.Portal>
          <Autocomplete.Positioner>
            <Autocomplete.Popup>
              <Autocomplete.Empty>No matches.</Autocomplete.Empty>
              <Autocomplete.List>
                {(item: string) => (
                  <Autocomplete.Item key={item} value={item}>
                    {item}
                  </Autocomplete.Item>
                )}
              </Autocomplete.List>
            </Autocomplete.Popup>
          </Autocomplete.Positioner>
        </Autocomplete.Portal>
      </Autocomplete.Root>
    </Specimen>
  );
}

/* ------------------------------------------------------------------ Forms */

function Forms() {
  const [sent, setSent] = useState<string | null>(null);
  return (
    <Specimen title="Form · Fieldset">
      <Form
        onSubmit={(e) => {
          e.preventDefault();
          setSent(String(new FormData(e.currentTarget).get('slug') ?? ''));
        }}
      >
        <Fieldset.Root>
          <Fieldset.Legend>New writing</Fieldset.Legend>
          <Field.Root name="slug">
            <Fieldset.Label>Slug</Fieldset.Label>
            <Fieldset.Control required pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="better-social-proof" />
            <Fieldset.Description>Lowercase, numbers and dashes.</Fieldset.Description>
            <Fieldset.Error />
          </Field.Root>
        </Fieldset.Root>
        <Form.Action type="submit">Create</Form.Action>
      </Form>
      {sent !== null && <p className="lab-meta">Submitted: {sent}</p>}
    </Specimen>
  );
}

/* ------------------------------------------------------------- Disclosure */

function Disclosure() {
  return (
    <>
      <Specimen title="Tabs">
        <Tabs.Root defaultValue="stamps">
          <Tabs.List aria-label="Lab views">
            <Tabs.Tab value="stamps">Stamps</Tabs.Tab>
            <Tabs.Tab value="notebook">Notebook</Tabs.Tab>
            <Tabs.Tab value="json">JSON</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="stamps">
            <Tabs.Content>Every design in all four brand colours.</Tabs.Content>
          </Tabs.Panel>
          <Tabs.Panel value="notebook">
            <Tabs.Content>The spread, with working page turns.</Tabs.Content>
          </Tabs.Panel>
          <Tabs.Panel value="json">
            <Tabs.Content>Paste-ready design values.</Tabs.Content>
          </Tabs.Panel>
        </Tabs.Root>
      </Specimen>

      <Specimen title="Accordion · Collapsible">
        <Accordion.Root>
          {[
            ['ink', 'Ink', 'Turbulence frequency, octaves and displacement scale.'],
            ['type', 'Type', 'Arc sizes, date position and rule geometry.'],
          ].map(([v, title, body]) => (
            <Accordion.Item key={v} value={v}>
              <Accordion.Header>
                <Accordion.Trigger>
                  {title}
                  <Accordion.Indicator>
                    <ThemedIcon name="chevronRight" />
                  </Accordion.Indicator>
                </Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Panel>
                <Accordion.Content>{body}</Accordion.Content>
              </Accordion.Panel>
            </Accordion.Item>
          ))}
        </Accordion.Root>
        <Collapsible.Root>
          <Collapsible.Trigger>
            Design JSON
            <Collapsible.Indicator>
              <ThemedIcon name="chevronRight" />
            </Collapsible.Indicator>
          </Collapsible.Trigger>
          <Collapsible.Panel>
            <Collapsible.Content>{'{ "opacity": 0.62 }'}</Collapsible.Content>
          </Collapsible.Panel>
        </Collapsible.Root>
      </Specimen>
    </>
  );
}

/* --------------------------------------------------------------- Overlays */

function Overlays() {
  return (
    <>
      <Specimen title="Dialog · Alert dialog · Drawer">
        <div className="lab-row">
          <Dialog.Root>
            <Dialog.Trigger>Open dialog</Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Backdrop />
              <Dialog.Popup>
                <Dialog.Title>Rename writing</Dialog.Title>
                <Dialog.Description>The slug stays the same; only the title changes.</Dialog.Description>
                <Field.Root>
                  <Field.Label>Title</Field.Label>
                  <Field.Control defaultValue="Better social proof" />
                </Field.Root>
                <div className="lab-row">
                  <Dialog.Close>Cancel</Dialog.Close>
                  <Dialog.Action>Save</Dialog.Action>
                </div>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>

          <AlertDialog.Root>
            <AlertDialog.Trigger>Discard edits</AlertDialog.Trigger>
            <AlertDialog.Portal>
              <AlertDialog.Backdrop />
              <AlertDialog.Popup>
                <AlertDialog.Title>Discard unsaved edits?</AlertDialog.Title>
                <AlertDialog.Description>This can't be undone.</AlertDialog.Description>
                <div className="lab-row">
                  <AlertDialog.Close>Keep editing</AlertDialog.Close>
                  <AlertDialog.Action>Discard</AlertDialog.Action>
                </div>
              </AlertDialog.Popup>
            </AlertDialog.Portal>
          </AlertDialog.Root>

          <Drawer.Root>
            <Drawer.Trigger>Open drawer</Drawer.Trigger>
            <Drawer.Portal>
              <Drawer.Backdrop />
              <Drawer.Viewport>
                <Drawer.Popup>
                  <Drawer.Content>
                    <Drawer.Title>Stamp details</Drawer.Title>
                    <Drawer.Description>DK · pixel · green · postal</Drawer.Description>
                    <Drawer.Close>Close</Drawer.Close>
                  </Drawer.Content>
                </Drawer.Popup>
              </Drawer.Viewport>
            </Drawer.Portal>
          </Drawer.Root>
        </div>
      </Specimen>

      <Specimen title="Popover · Tooltip · Preview card">
        <div className="lab-row">
          <Popover.Root>
            <Popover.Trigger>Popover</Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>
                  <Popover.Title>Notebook paper</Popover.Title>
                  <Popover.Description>#0E0E0E, dialled in the stamp lab.</Popover.Description>
                  <Popover.Close>Done</Popover.Close>
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>

          <Tooltip.Root>
            <Tooltip.Trigger>Hover me</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup>Copies the design JSON</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          </Tooltip.Root>

          <PreviewCard.Root>
            <PreviewCard.Trigger href="/writings">Writings</PreviewCard.Trigger>
            <PreviewCard.Portal>
              <PreviewCard.Positioner>
                <PreviewCard.Popup>
                  <PreviewCard.Title>Writings</PreviewCard.Title>
                  <PreviewCard.Description>Essays and case studies.</PreviewCard.Description>
                </PreviewCard.Popup>
              </PreviewCard.Positioner>
            </PreviewCard.Portal>
          </PreviewCard.Root>
        </div>
      </Specimen>
    </>
  );
}

/* ------------------------------------------------------------------ Menus */

function MenuItems() {
  return (
    <>
      <Menu.Item>Duplicate</Menu.Item>
      <Menu.Item>Rename</Menu.Item>
      <Menu.Separator />
      <Menu.CheckboxItem defaultChecked>
        <Menu.CheckboxItemIndicator>
          <ThemedIcon name="check" />
        </Menu.CheckboxItemIndicator>
        Show tiers
      </Menu.CheckboxItem>
    </>
  );
}

function Menus() {
  return (
    <Specimen title="Menu · Menubar · Context menu">
      <div className="lab-row">
        <Menu.Root>
          <Menu.Trigger>
            Actions <ThemedIcon name="chevronDown" />
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <MenuItems />
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>

        <Menubar>
          {['File', 'Edit'].map((label) => (
            <Menu.Root key={label}>
              <Menubar.Trigger>{label}</Menubar.Trigger>
              <Menu.Portal>
                <Menu.Positioner>
                  <Menu.Popup>
                    <MenuItems />
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
          ))}
        </Menubar>
      </div>

      <ContextMenu.Root>
        <ContextMenu.Trigger>Right-click this area</ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup>
              <ContextMenu.Item>Copy stamp</ContextMenu.Item>
              <ContextMenu.Item>Rotate</ContextMenu.Item>
              <ContextMenu.Separator />
              <ContextMenu.Item>Remove</ContextMenu.Item>
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    </Specimen>
  );
}

/* ------------------------------------------------------------- Navigation */

function Navigation() {
  return (
    <Specimen title="Navigation menu">
      <NavigationMenu.Root>
        <NavigationMenu.List>
          <NavigationMenu.Item>
            <NavigationMenu.Trigger>
              Labs <NavigationMenu.Icon />
            </NavigationMenu.Trigger>
            <NavigationMenu.Content>
              <NavigationMenu.Link href="/admin/stamp-lab">Stamp lab</NavigationMenu.Link>
              <NavigationMenu.Link href="/admin/ui">Component lab</NavigationMenu.Link>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
          <NavigationMenu.Item>
            <NavigationMenu.Link href="/admin">Index</NavigationMenu.Link>
          </NavigationMenu.Item>
        </NavigationMenu.List>
        <NavigationMenu.Portal>
          <NavigationMenu.Positioner>
            <NavigationMenu.Popup>
              <NavigationMenu.Viewport />
            </NavigationMenu.Popup>
          </NavigationMenu.Positioner>
        </NavigationMenu.Portal>
      </NavigationMenu.Root>
    </Specimen>
  );
}

/* ---------------------------------------------------------------- Display */

function Display() {
  return (
    <Specimen title="Avatar · Separator · Scroll area · Icon">
      <div className="lab-row">
        <Avatar.Root>
          <Avatar.Image src="/apple-icon.png" alt="Folio of Joy" />
          <Avatar.Fallback>JS</Avatar.Fallback>
        </Avatar.Root>
        <Avatar.Root>
          <Avatar.Fallback>JS</Avatar.Fallback>
        </Avatar.Root>
        <ThemedIcon name="stamp" />
        <ThemedIcon name="globe" />
        <ThemedIcon name="pencil" />
      </div>
      <Separator />
      <ScrollArea.Root style={{ height: '8rem' }}>
        <ScrollArea.Viewport>
          <ScrollArea.Content>
            {COUNTRIES.concat(COUNTRIES).map((c, i) => (
              <p key={i}>{c}</p>
            ))}
          </ScrollArea.Content>
        </ScrollArea.Viewport>
        <ScrollArea.Scrollbar>
          <ScrollArea.Thumb />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    </Specimen>
  );
}

/* --------------------------------------------------------------- Feedback */

function Feedback() {
  const toasts = Toast.useToastManager();
  return (
    <Specimen title="Toast">
      <div className="lab-row">
        <Button
          variant="secondary"
          onClick={() => toasts.add({ title: 'Saved', description: 'Commit + deploy to publish.' })}
        >
          Show toast
        </Button>
      </div>
    </Specimen>
  );
}

function ToastViewport() {
  const { toasts } = Toast.useToastManager();
  return (
    <Toast.Portal>
      <Toast.Viewport>
        {toasts.map((t) => (
          <Toast.Root key={t.id} toast={t}>
            <Toast.Content>
              <Toast.Title />
              <Toast.Description />
              <Toast.Close aria-label="Dismiss">
                <ThemedIcon name="close" />
              </Toast.Close>
            </Toast.Content>
          </Toast.Root>
        ))}
      </Toast.Viewport>
    </Toast.Portal>
  );
}
