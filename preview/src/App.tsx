import { useState } from "react";

// Actions
import { Button } from "./components/button/button";

// Forms
import { Input } from "./components/input/input";
import { Textarea } from "./components/textarea/textarea";
import { Checkbox } from "./components/checkbox/checkbox";
import { Switch } from "./components/switch/switch";
import { Slider } from "./components/slider/slider";
import { RadioGroup, RadioItem } from "./components/radio-group/radio-group";
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
} from "./components/select/select";
import { Combobox } from "./components/combobox/combobox";
import { SegmentedControl } from "./components/segmented-control/segmented-control";

// Layout
import { Card } from "./components/card/card";
import { Separator } from "./components/separator/separator";
import { AspectRatio } from "./components/aspect-ratio/aspect-ratio";

// Feedback
import { Badge } from "./components/badge/badge";
import { Progress } from "./components/progress/progress";
import { Skeleton } from "./components/skeleton/skeleton";
import { Spinner } from "./components/spinner/spinner";
import { ToastProvider, useToast } from "./components/toast/toast";

// Overlay
import {
  Dialog,
  DialogHeader,
  DialogBody,
  DialogFooter,
} from "./components/dialog/dialog";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "./components/popover/popover";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "./components/tooltip/tooltip";

// Navigation
import { Pagination } from "./components/pagination/pagination";
import { Tabs, TabList, Tab, TabPanel } from "./components/tabs/tabs";

// Data Display
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "./components/accordion/accordion";
import { Avatar } from "./components/avatar/avatar";
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from "./components/collapsible/collapsible";
import { Kbd } from "./components/kbd/kbd";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "./components/table/table";

/* ─── Helpers ─── */

const sectionLabel = (num: string, label: string) => (
  <p
    className="text-xs uppercase tracking-[0.2em] mb-3"
    style={{
      fontFamily: "var(--typography-label-family)",
      color: "var(--color-muted-foreground)",
    }}
  >
    {num} — {label}
  </p>
);

const sectionTitle = (text: string) => (
  <h2
    className="text-2xl font-normal tracking-tight mb-8"
    style={{
      fontFamily: "var(--typography-heading-family)",
      color: "var(--color-heading)",
      letterSpacing: "-0.02em",
    }}
  >
    {text}
  </h2>
);

const demoCard = (title: string, children: React.ReactNode) => (
  <div
    className="p-6 rounded-2xl border space-y-4"
    style={{
      background: "var(--color-surface)",
      borderColor: "var(--color-border-subtle)",
    }}
  >
    <h3
      className="text-sm font-medium"
      style={{ color: "var(--color-secondary-foreground)" }}
    >
      {title}
    </h3>
    {children}
  </div>
);

/* ─── Toast Demo (needs hook inside provider) ─── */

function ToastDemo() {
  const { toast } = useToast();
  return (
    <div className="flex flex-wrap gap-3">
      <Button
        variant="secondary"
        size="sm"
        onClick={() => toast({ title: "Saved", description: "Changes saved." })}
      >
        Default toast
      </Button>
      <Button
        variant="secondary"
        size="sm"
        onClick={() =>
          toast({
            title: "Deployed",
            description: "v1.2.3 is live.",
            variant: "success",
          })
        }
      >
        Success toast
      </Button>
      <Button
        variant="secondary"
        size="sm"
        onClick={() =>
          toast({
            title: "Build failed",
            description: "Check pipeline logs.",
            variant: "error",
          })
        }
      >
        Error toast
      </Button>
    </div>
  );
}

/* ─── App ─── */

function App() {
  const [loading, setLoading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [progress, setProgress] = useState(45);
  const [page, setPage] = useState(3);
  const [sliderVal, setSliderVal] = useState(40);

  return (
    <ToastProvider>
      <div className="min-h-screen py-16 px-8">
        <div className="max-w-3xl mx-auto space-y-20">
          {/* Hero */}
          <header className="space-y-2">
            <h1
              className="text-5xl font-normal tracking-tight"
              style={{
                fontFamily: "var(--typography-display-family)",
                color: "var(--color-heading)",
                letterSpacing: "-0.03em",
              }}
            >
              <em>Hydrogen</em>
            </h1>
            <p
              className="text-lg"
              style={{ color: "var(--color-secondary-foreground)" }}
            >
              28 components. Dark-first. Plasma blue.
            </p>
          </header>

          {/* 01 — Actions */}
          <section>
            {sectionLabel("01", "Actions")}
            {sectionTitle("Button")}
            <div className="space-y-6">
              {demoCard(
                "Variants",
                <div className="flex flex-wrap gap-3 items-center">
                  <Button variant="primary">Primary</Button>
                  <Button variant="secondary">Secondary</Button>
                  <Button variant="ghost">Ghost</Button>
                  <Button variant="danger">Danger</Button>
                </div>,
              )}
              {demoCard(
                "Sizes",
                <div className="flex flex-wrap gap-3 items-center">
                  <Button size="sm">Small</Button>
                  <Button size="md">Medium</Button>
                  <Button size="lg">Large</Button>
                </div>,
              )}
              {demoCard(
                "States",
                <div className="flex flex-wrap gap-3 items-center">
                  <Button disabled>Disabled</Button>
                  <Button
                    loading={loading}
                    onClick={() => {
                      setLoading(true);
                      setTimeout(() => setLoading(false), 2000);
                    }}
                  >
                    {loading ? "Saving..." : "Click to load"}
                  </Button>
                </div>,
              )}
            </div>
          </section>

          {/* 02 — Forms */}
          <section>
            {sectionLabel("02", "Forms")}
            {sectionTitle("Inputs & Controls")}
            <div className="space-y-6">
              {demoCard(
                "Input",
                <div className="space-y-3 max-w-sm">
                  <Input label="Email" placeholder="you@example.com" />
                  <Input
                    label="Error state"
                    variant="error"
                    errorMessage="Invalid email"
                    defaultValue="bad@"
                  />
                </div>,
              )}
              {demoCard(
                "Textarea",
                <div className="max-w-sm">
                  <Textarea
                    label="Message"
                    placeholder="Type your message..."
                    size="md"
                  />
                </div>,
              )}
              {demoCard(
                "Checkbox & Switch",
                <div className="flex flex-wrap gap-8 items-start">
                  <div className="space-y-3">
                    <Checkbox label="Accept terms" />
                    <Checkbox label="Indeterminate" indeterminate />
                    <Checkbox label="Disabled" disabled />
                  </div>
                  <div className="space-y-3">
                    <Switch label="Dark mode" defaultChecked />
                    <Switch label="Notifications" />
                    <Switch label="Disabled" disabled />
                  </div>
                </div>,
              )}
              {demoCard(
                "Slider",
                <div className="max-w-sm space-y-4">
                  <Slider
                    label="Volume"
                    min={0}
                    max={100}
                    value={sliderVal}
                    onChange={(v: number) => setSliderVal(v)}
                  />
                </div>,
              )}
              {demoCard(
                "Radio Group",
                <RadioGroup label="Plan" defaultValue="pro">
                  <RadioItem value="free" label="Free" />
                  <RadioItem value="pro" label="Pro" />
                  <RadioItem value="enterprise" label="Enterprise" />
                </RadioGroup>,
              )}
              {demoCard(
                "Select",
                <div className="max-w-xs">
                  <Select>
                    <SelectTrigger placeholder="Choose a framework" />
                    <SelectContent>
                      <SelectItem value="react" label="React" />
                      <SelectItem value="vue" label="Vue" />
                      <SelectItem value="svelte" label="Svelte" />
                      <SelectItem value="solid" label="Solid" />
                    </SelectContent>
                  </Select>
                </div>,
              )}
              {demoCard(
                "Combobox",
                <div className="max-w-xs">
                  <Combobox
                    placeholder="Search frameworks..."
                    options={[
                      { value: "react", label: "React" },
                      { value: "vue", label: "Vue" },
                      { value: "angular", label: "Angular" },
                      { value: "svelte", label: "Svelte" },
                      { value: "solid", label: "Solid" },
                    ]}
                  />
                </div>,
              )}
              {demoCard(
                "Segmented Control",
                <SegmentedControl
                  segments={[
                    { value: "daily", label: "Daily" },
                    { value: "weekly", label: "Weekly" },
                    { value: "monthly", label: "Monthly" },
                  ]}
                  defaultValue="weekly"
                />,
              )}
            </div>
          </section>

          {/* 03 — Layout */}
          <section>
            {sectionLabel("03", "Layout")}
            {sectionTitle("Structure")}
            <div className="space-y-6">
              {demoCard(
                "Card",
                <div className="grid grid-cols-2 gap-4">
                  <Card>
                    <Card.Header>Static card</Card.Header>
                    <p
                      className="text-sm"
                      style={{ color: "var(--color-secondary-foreground)" }}
                    >
                      Default variant — no hover effects.
                    </p>
                  </Card>
                  <Card variant="interactive" onClick={() => {}}>
                    <Card.Header>Interactive</Card.Header>
                    <p
                      className="text-sm"
                      style={{ color: "var(--color-secondary-foreground)" }}
                    >
                      Hover me — lifts and glows.
                    </p>
                  </Card>
                </div>,
              )}
              {demoCard(
                "Separator",
                <div className="space-y-4">
                  <p
                    className="text-sm"
                    style={{ color: "var(--color-foreground)" }}
                  >
                    Content above
                  </p>
                  <Separator />
                  <p
                    className="text-sm"
                    style={{ color: "var(--color-foreground)" }}
                  >
                    Content below
                  </p>
                </div>,
              )}
              {demoCard(
                "Aspect Ratio",
                <div className="max-w-xs">
                  <AspectRatio ratio={16 / 9}>
                    <div
                      className="w-full h-full rounded-lg flex items-center justify-center text-sm"
                      style={{
                        background: "var(--color-surface-elevated)",
                        color: "var(--color-muted-foreground)",
                      }}
                    >
                      16:9
                    </div>
                  </AspectRatio>
                </div>,
              )}
            </div>
          </section>

          {/* 04 — Feedback */}
          <section>
            {sectionLabel("04", "Feedback")}
            {sectionTitle("Status & Loading")}
            <div className="space-y-6">
              {demoCard(
                "Badge",
                <div className="flex flex-wrap gap-3 items-center">
                  <Badge>Default</Badge>
                  <Badge variant="success" dot>
                    Online
                  </Badge>
                  <Badge variant="warning">Pending</Badge>
                  <Badge variant="error">Failed</Badge>
                  <Badge variant="secondary">Draft</Badge>
                </div>,
              )}
              {demoCard(
                "Progress",
                <div className="space-y-4 max-w-sm">
                  <Progress value={progress} label="Upload progress" />
                  <Progress variant="indeterminate" label="Loading..." />
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setProgress(Math.max(0, progress - 15))}
                    >
                      -15%
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setProgress(Math.min(100, progress + 15))}
                    >
                      +15%
                    </Button>
                  </div>
                </div>,
              )}
              {demoCard(
                "Skeleton",
                <div className="space-y-3 max-w-sm">
                  <div className="flex items-center gap-3">
                    <Skeleton variant="circular" size="md" />
                    <div className="flex-1 space-y-2">
                      <Skeleton variant="text" size="sm" />
                      <Skeleton variant="text" size="sm" width="60%" />
                    </div>
                  </div>
                  <Skeleton variant="rectangular" size="lg" />
                </div>,
              )}
              {demoCard(
                "Spinner",
                <div className="flex gap-6 items-center">
                  <Spinner size="sm" />
                  <Spinner size="md" />
                  <Spinner size="lg" />
                </div>,
              )}
              {demoCard("Toast", <ToastDemo />)}
            </div>
          </section>

          {/* 05 — Overlay */}
          <section>
            {sectionLabel("05", "Overlay")}
            {sectionTitle("Dialogs & Popups")}
            <div className="space-y-6">
              {demoCard(
                "Dialog",
                <div className="flex gap-3">
                  <Button
                    variant="secondary"
                    onClick={() => setDialogOpen(true)}
                  >
                    Open dialog
                  </Button>
                  <Dialog
                    open={dialogOpen}
                    onOpenChange={setDialogOpen}
                    size="md"
                  >
                    <DialogHeader title="Confirm action" />
                    <DialogBody>
                      <p
                        className="text-sm"
                        style={{ color: "var(--color-secondary-foreground)" }}
                      >
                        This action cannot be undone. Are you sure you want to
                        continue?
                      </p>
                    </DialogBody>
                    <DialogFooter>
                      <Button
                        variant="secondary"
                        onClick={() => setDialogOpen(false)}
                      >
                        Cancel
                      </Button>
                      <Button
                        variant="primary"
                        onClick={() => setDialogOpen(false)}
                      >
                        Confirm
                      </Button>
                    </DialogFooter>
                  </Dialog>
                </div>,
              )}
              {demoCard(
                "Popover",
                <Popover>
                  <PopoverTrigger>
                    <span
                      className="inline-flex items-center justify-center px-4 py-2 rounded-[10px] text-sm font-medium border cursor-pointer"
                      style={{
                        background: "var(--color-surface-elevated)",
                        borderColor: "var(--color-border)",
                        color: "var(--color-foreground)",
                      }}
                    >
                      Open popover
                    </span>
                  </PopoverTrigger>
                  <PopoverContent>
                    <div className="p-4 space-y-2">
                      <p
                        className="text-sm font-medium"
                        style={{ color: "var(--color-heading)" }}
                      >
                        Popover content
                      </p>
                      <p
                        className="text-sm"
                        style={{ color: "var(--color-muted-foreground)" }}
                      >
                        Floating panel anchored to trigger.
                      </p>
                    </div>
                  </PopoverContent>
                </Popover>,
              )}
              {demoCard(
                "Tooltip",
                <div className="flex gap-4">
                  <Tooltip>
                    <TooltipTrigger>
                      <Button variant="secondary" size="sm">
                        Hover me
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Helpful tooltip text</TooltipContent>
                  </Tooltip>
                </div>,
              )}
            </div>
          </section>

          {/* 06 — Navigation */}
          <section>
            {sectionLabel("06", "Navigation")}
            {sectionTitle("Tabs & Pagination")}
            <div className="space-y-6">
              {demoCard(
                "Tabs",
                <Tabs defaultTab="overview">
                  <TabList>
                    <Tab value="overview">Overview</Tab>
                    <Tab value="specs">Specs</Tab>
                    <Tab value="tokens">Tokens</Tab>
                  </TabList>
                  <TabPanel value="overview">
                    <p
                      className="text-sm py-4"
                      style={{ color: "var(--color-secondary-foreground)" }}
                    >
                      Hydrogen design system overview.
                    </p>
                  </TabPanel>
                  <TabPanel value="specs">
                    <p
                      className="text-sm py-4"
                      style={{ color: "var(--color-secondary-foreground)" }}
                    >
                      28 component specifications.
                    </p>
                  </TabPanel>
                  <TabPanel value="tokens">
                    <p
                      className="text-sm py-4"
                      style={{ color: "var(--color-secondary-foreground)" }}
                    >
                      Colors, typography, spacing, borders, shadows, motion.
                    </p>
                  </TabPanel>
                </Tabs>,
              )}
              {demoCard(
                "Pagination",
                <Pagination
                  page={page}
                  totalPages={10}
                  onPageChange={setPage}
                />,
              )}
            </div>
          </section>

          {/* 07 — Data Display */}
          <section>
            {sectionLabel("07", "Data Display")}
            {sectionTitle("Content & Tables")}
            <div className="space-y-6">
              {demoCard(
                "Accordion",
                <Accordion variant="default" defaultValue={["item-1"]}>
                  <AccordionItem value="item-1">
                    <AccordionTrigger>What is Hydrogen?</AccordionTrigger>
                    <AccordionContent>
                      A dark-first design system with plasma blue accents.
                      Instrument Serif + DM Sans type pairing.
                    </AccordionContent>
                  </AccordionItem>
                  <AccordionItem value="item-2">
                    <AccordionTrigger>How does Stitch work?</AccordionTrigger>
                    <AccordionContent>
                      YAML specs in, React components out. AI generation with
                      TypeScript validation gate.
                    </AccordionContent>
                  </AccordionItem>
                  <AccordionItem value="item-3">
                    <AccordionTrigger>Is it production-ready?</AccordionTrigger>
                    <AccordionContent>
                      v0.2 ships the default component set. Lock approved output
                      before shipping.
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>,
              )}
              {demoCard(
                "Avatar",
                <div className="flex gap-3 items-center">
                  <Avatar size="xs" name="GJ" />
                  <Avatar size="sm" name="Ada Lovelace" />
                  <Avatar size="md" name="Claude" />
                  <Avatar size="lg" name="Hydrogen" />
                </div>,
              )}
              {demoCard(
                "Collapsible",
                <Collapsible>
                  <CollapsibleTrigger>
                    <span
                      className="inline-flex items-center justify-center px-3 py-1.5 rounded-[10px] text-sm font-medium border cursor-pointer"
                      style={{
                        background: "var(--color-surface-elevated)",
                        borderColor: "var(--color-border)",
                        color: "var(--color-foreground)",
                      }}
                    >
                      Toggle details
                    </span>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <p
                      className="text-sm pt-3"
                      style={{ color: "var(--color-secondary-foreground)" }}
                    >
                      Hidden content that slides into view with animated height.
                    </p>
                  </CollapsibleContent>
                </Collapsible>,
              )}
              {demoCard(
                "Kbd",
                <div className="flex gap-2 items-center">
                  <Kbd>⌘</Kbd>
                  <Kbd>K</Kbd>
                  <span
                    className="text-sm mx-2"
                    style={{ color: "var(--color-muted-foreground)" }}
                  >
                    or
                  </span>
                  <Kbd>Ctrl</Kbd>
                  <span
                    className="text-xs"
                    style={{ color: "var(--color-muted-foreground)" }}
                  >
                    +
                  </span>
                  <Kbd>Shift</Kbd>
                  <span
                    className="text-xs"
                    style={{ color: "var(--color-muted-foreground)" }}
                  >
                    +
                  </span>
                  <Kbd>P</Kbd>
                </div>,
              )}
              {demoCard(
                "Table",
                <Table variant="striped" size="sm">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Component</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Variants</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    <TableRow>
                      <TableCell>Button</TableCell>
                      <TableCell>Leaf</TableCell>
                      <TableCell>4</TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell>Dialog</TableCell>
                      <TableCell>Compound</TableCell>
                      <TableCell>4</TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell>Combobox</TableCell>
                      <TableCell>Compound</TableCell>
                      <TableCell>3</TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell>Badge</TableCell>
                      <TableCell>Leaf</TableCell>
                      <TableCell>5</TableCell>
                    </TableRow>
                  </TableBody>
                </Table>,
              )}
            </div>
          </section>

          {/* Footer */}
          <footer className="pt-8">
            <Separator />
            <p
              className="text-xs mt-6 tracking-[0.15em] uppercase"
              style={{
                fontFamily: "var(--typography-label-family)",
                color: "var(--color-muted-foreground)",
              }}
            >
              Stitch v0.2 — Hydrogen Design System — 28 components
            </p>
          </footer>
        </div>
      </div>
    </ToastProvider>
  );
}

export default App;
