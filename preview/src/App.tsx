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

/* ─── Toast Demo ─── */

function ToastDemo() {
  const { toast } = useToast();
  return (
    <div className="flex flex-wrap gap-3">
      <Button
        variant="secondary"
        size="sm"
        onClick={() => toast({ title: "Saved", description: "Changes saved." })}
      >
        Default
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
        Success
      </Button>
      <Button
        variant="secondary"
        size="sm"
        onClick={() =>
          toast({
            title: "Build failed",
            description: "Check logs.",
            variant: "error",
          })
        }
      >
        Error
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
      {/* ═══ HERO ═══ */}
      <section className="hero">
        <div className="hero-glow" />
        <div className="hero-badge">Component Library v0.2</div>
        <h1>
          <em>Hydrogen</em>
        </h1>
        <p className="hero-sub">
          A minimal, luminous design system built for clarity, speed, and calm
          precision. 28 components, dark-first.
        </p>
      </section>

      <div className="divider" />

      {/* ═══ 01 — ACTIONS ═══ */}
      <section className="section">
        <p className="section-label">01 — Actions</p>
        <h2 className="section-title">Button</h2>
        <div className="comp-grid">
          <div className="comp-card">
            <span className="comp-card-label">Variants</span>
            <div className="flex flex-wrap gap-3 items-center">
              <Button variant="primary">Primary</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="danger">Danger</Button>
            </div>
          </div>
          <div className="comp-card">
            <span className="comp-card-label">Sizes</span>
            <div className="flex flex-wrap gap-3 items-center">
              <Button size="sm">Small</Button>
              <Button size="md">Medium</Button>
              <Button size="lg">Large</Button>
            </div>
          </div>
          <div className="comp-card">
            <span className="comp-card-label">States</span>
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
            </div>
          </div>
        </div>
      </section>

      <div className="divider" />

      {/* ═══ 02 — FORMS ═══ */}
      <section className="section">
        <p className="section-label">02 — Forms</p>
        <h2 className="section-title">Inputs & Controls</h2>
        <div className="comp-grid">
          <div className="comp-card">
            <span className="comp-card-label">Text Input</span>
            <div className="space-y-4">
              <div className="space-y-2">
                <label
                  className="block text-sm font-medium"
                  style={{ color: "var(--color-secondary-foreground)" }}
                >
                  Email
                </label>
                <Input placeholder="you@example.com" />
              </div>
              <div className="space-y-2">
                <label
                  className="block text-sm font-medium"
                  style={{ color: "var(--color-secondary-foreground)" }}
                >
                  Error state
                </label>
                <Input variant="error" defaultValue="bad@" />
                <p
                  className="text-xs"
                  style={{ color: "var(--color-destructive)" }}
                >
                  Invalid email
                </p>
              </div>
            </div>
          </div>
          <div className="comp-card">
            <span className="comp-card-label">Textarea</span>
            <div className="space-y-2">
              <label
                className="block text-sm font-medium"
                style={{ color: "var(--color-secondary-foreground)" }}
              >
                Message
              </label>
              <Textarea placeholder="Type your message..." size="md" />
            </div>
          </div>
          <div className="comp-card">
            <span className="comp-card-label">Checkbox</span>
            <div className="space-y-3">
              <Checkbox label="Accept terms" />
              <Checkbox label="Indeterminate" indeterminate />
              <Checkbox label="Disabled" disabled />
            </div>
          </div>
          <div className="comp-card">
            <span className="comp-card-label">Switch / Toggle</span>
            <div className="space-y-3">
              <Switch label="Dark mode" defaultChecked />
              <Switch label="Notifications" />
              <Switch label="Disabled" disabled />
            </div>
          </div>
          <div className="comp-card">
            <span className="comp-card-label">Slider</span>
            <Slider
              label="Volume"
              min={0}
              max={100}
              value={sliderVal}
              onChange={(v: number) => setSliderVal(v)}
            />
          </div>
          <div className="comp-card">
            <span className="comp-card-label">Radio Group</span>
            <RadioGroup label="Plan" defaultValue="pro">
              <RadioItem value="free" label="Free" />
              <RadioItem value="pro" label="Pro" />
              <RadioItem value="enterprise" label="Enterprise" />
            </RadioGroup>
          </div>
          <div className="comp-card">
            <span className="comp-card-label">Select</span>
            <Select>
              <SelectTrigger placeholder="Choose a framework" />
              <SelectContent>
                <SelectItem value="react" label="React" />
                <SelectItem value="vue" label="Vue" />
                <SelectItem value="svelte" label="Svelte" />
                <SelectItem value="solid" label="Solid" />
              </SelectContent>
            </Select>
          </div>
          <div className="comp-card">
            <span className="comp-card-label">Combobox</span>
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
          </div>
          <div className="comp-card comp-card-wide">
            <span className="comp-card-label">Segmented Control</span>
            <SegmentedControl
              segments={[
                { value: "daily", label: "Daily" },
                { value: "weekly", label: "Weekly" },
                { value: "monthly", label: "Monthly" },
              ]}
              defaultValue="weekly"
            />
          </div>
        </div>
      </section>

      <div className="divider" />

      {/* ═══ 03 — LAYOUT ═══ */}
      <section className="section">
        <p className="section-label">03 — Layout</p>
        <h2 className="section-title">Structure</h2>
        <div className="comp-grid">
          <div className="comp-card comp-card-wide">
            <span className="comp-card-label">Card</span>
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
            </div>
          </div>
          <div className="comp-card">
            <span className="comp-card-label">Separator</span>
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
            </div>
          </div>
          <div className="comp-card">
            <span className="comp-card-label">Aspect Ratio</span>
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
          </div>
        </div>
      </section>

      <div className="divider" />

      {/* ═══ 04 — FEEDBACK ═══ */}
      <section className="section">
        <p className="section-label">04 — Feedback</p>
        <h2 className="section-title">Status & Loading</h2>
        <div className="comp-grid">
          <div className="comp-card">
            <span className="comp-card-label">Badges</span>
            <div className="flex flex-wrap gap-3 items-center">
              <Badge>Default</Badge>
              <Badge variant="success" dot>
                Online
              </Badge>
              <Badge variant="warning">Pending</Badge>
              <Badge variant="error">Failed</Badge>
              <Badge variant="secondary">Draft</Badge>
            </div>
          </div>
          <div className="comp-card">
            <span className="comp-card-label">Progress</span>
            <div className="space-y-4">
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
            </div>
          </div>
          <div className="comp-card">
            <span className="comp-card-label">Skeleton</span>
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <Skeleton variant="circular" size="md" />
                <div className="flex-1 space-y-2">
                  <Skeleton variant="text" size="sm" />
                  <Skeleton variant="text" size="sm" width="60%" />
                </div>
              </div>
              <Skeleton variant="rectangular" size="lg" />
            </div>
          </div>
          <div className="comp-card">
            <span className="comp-card-label">Spinner</span>
            <div className="flex gap-6 items-center">
              <Spinner size="sm" />
              <Spinner size="md" />
              <Spinner size="lg" />
            </div>
          </div>
          <div className="comp-card comp-card-wide">
            <span className="comp-card-label">Toast</span>
            <ToastDemo />
          </div>
        </div>
      </section>

      <div className="divider" />

      {/* ═══ 05 — OVERLAY ═══ */}
      <section className="section">
        <p className="section-label">05 — Overlay</p>
        <h2 className="section-title">Dialogs & Popups</h2>
        <div className="comp-grid">
          <div className="comp-card">
            <span className="comp-card-label">Dialog</span>
            <Button variant="secondary" onClick={() => setDialogOpen(true)}>
              Open dialog
            </Button>
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen} size="md">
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
                <Button variant="primary" onClick={() => setDialogOpen(false)}>
                  Confirm
                </Button>
              </DialogFooter>
            </Dialog>
          </div>
          <div className="comp-card">
            <span className="comp-card-label">Popover</span>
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
            </Popover>
          </div>
          <div className="comp-card">
            <span className="comp-card-label">Tooltip</span>
            <Tooltip>
              <TooltipTrigger>
                <Button variant="secondary" size="sm">
                  Hover me
                </Button>
              </TooltipTrigger>
              <TooltipContent>Helpful tooltip text</TooltipContent>
            </Tooltip>
          </div>
        </div>
      </section>

      <div className="divider" />

      {/* ═══ 06 — NAVIGATION ═══ */}
      <section className="section">
        <p className="section-label">06 — Navigation</p>
        <h2 className="section-title">Tabs & Pagination</h2>
        <div className="comp-grid">
          <div className="comp-card comp-card-wide">
            <span className="comp-card-label">Tabs</span>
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
                  Hydrogen design system overview. A minimal, luminous system
                  built for clarity, speed, and calm precision.
                </p>
              </TabPanel>
              <TabPanel value="specs">
                <p
                  className="text-sm py-4"
                  style={{ color: "var(--color-secondary-foreground)" }}
                >
                  28 component specifications — from Button to Combobox.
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
            </Tabs>
          </div>
          <div className="comp-card comp-card-wide">
            <span className="comp-card-label">Pagination</span>
            <Pagination page={page} totalPages={10} onPageChange={setPage} />
          </div>
        </div>
      </section>

      <div className="divider" />

      {/* ═══ 07 — DATA DISPLAY ═══ */}
      <section className="section">
        <p className="section-label">07 — Data Display</p>
        <h2 className="section-title">Content & Tables</h2>
        <div className="comp-grid">
          <div className="comp-card comp-card-wide">
            <span className="comp-card-label">Accordion</span>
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
            </Accordion>
          </div>
          <div className="comp-card">
            <span className="comp-card-label">Avatar</span>
            <div className="flex gap-3 items-center">
              <Avatar size="xs" name="GJ" />
              <Avatar size="sm" name="Ada Lovelace" />
              <Avatar size="md" name="Claude" />
              <Avatar size="lg" name="Hydrogen" />
            </div>
          </div>
          <div className="comp-card">
            <span className="comp-card-label">Collapsible</span>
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
            </Collapsible>
          </div>
          <div className="comp-card">
            <span className="comp-card-label">Kbd</span>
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
            </div>
          </div>
          <div className="comp-card comp-card-wide">
            <span className="comp-card-label">Table</span>
            <Table variant="striped" size="sm">
              <TableHeader>
                <TableRow>
                  <TableHead>Component</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Variants</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell>Button</TableCell>
                  <TableCell>Leaf</TableCell>
                  <TableCell>4</TableCell>
                  <TableCell>
                    <Badge variant="success" size="sm" dot>
                      Ready
                    </Badge>
                  </TableCell>
                </TableRow>
                <TableRow>
                  <TableCell>Dialog</TableCell>
                  <TableCell>Compound</TableCell>
                  <TableCell>4</TableCell>
                  <TableCell>
                    <Badge variant="success" size="sm" dot>
                      Ready
                    </Badge>
                  </TableCell>
                </TableRow>
                <TableRow>
                  <TableCell>Combobox</TableCell>
                  <TableCell>Compound</TableCell>
                  <TableCell>3</TableCell>
                  <TableCell>
                    <Badge variant="success" size="sm" dot>
                      Ready
                    </Badge>
                  </TableCell>
                </TableRow>
                <TableRow>
                  <TableCell>Toast</TableCell>
                  <TableCell>Compound</TableCell>
                  <TableCell>4</TableCell>
                  <TableCell>
                    <Badge variant="success" size="sm" dot>
                      Ready
                    </Badge>
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </div>
      </section>

      {/* ═══ FOOTER ═══ */}
      <footer className="site-footer">
        <p className="footer-logo">
          <em>H</em>
        </p>
        <p className="footer-sub">
          Hydrogen Design System — Light. Fast. Clear.
        </p>
      </footer>
    </ToastProvider>
  );
}

export default App;
