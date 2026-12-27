import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  Button,
  Input,
  Modal,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
} from "@heroui/react";
import { buttonVariants } from "@heroui/styles";
import { getRouteApi, Link } from "@tanstack/react-router";
import { FolderOpen, Plus } from "lucide-react";
import { AppFooter } from "../../components/AppFooter";
import { AppHeader } from "../../components/AppHeader";
import { BuildSwitcher } from "../builds/components/BuildSwitcher";
import { BuildVariants } from "../builds/components/BuildVariants";
import { variantNumeral } from "../builds/build.variants";
import { Loadout } from "./Mcd1Loadout";
import { Picker, targetTitle } from "./Mcd1Picker";
import { Mcd1ShareButton } from "./Mcd1Sharing";
import { Summary } from "./Mcd1Summary";
import {
  mcd1BuildIssues,
  mcd1FilledSlots,
  nextMcd1Target,
  type Mcd1Build,
  type Mcd1Target,
} from "./mcd1.build";
import { decodeMcd1Link } from "./mcd1.link";
import {
  activeMcd1Build,
  type Mcd1Snapshot,
} from "./mcd1.store";
import {
  addMcd1Variant,
  removeMcd1Variant,
  selectMcd1Variant,
  updateMcd1Variant,
} from "./mcd1.variants";
import { getMcd1Store, useMcd1Saved } from "./mcd1.saved";
import { Mcd1Credit } from "./Mcd1Credit";
import "./mcd1.css";

const subscribeMobile = (listener: () => void) => {
  const media = window.matchMedia("(max-width: 900px)");
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
};

function readShared(code?: string): { build?: Mcd1Build; error?: string } {
  if (!code) return {};
  try {
    return { build: decodeMcd1Link(code) };
  } catch (error) {
    return { error: (error as Error).message };
  }
}

const route = getRouteApi("/mcd1/build");

export function Mcd1BuildPage() {
  const snapshot = useMcd1Saved();
  const { b: code, community } = route.useSearch();
  return (
    <>
      <AppHeader active="build" />
      <main id="main" className="shell build-page">
        <header className="build-introduction">
          <h1>Minecraft Dungeons 1 build maker</h1>
        </header>
        {community === "post" && (
          <div className="community-builder-return">
            <span className="muted">
              Equip your loadout, then share it with the community.
            </span>
            <Link
              to="/mcd1/community/new"
              className={buttonVariants({ variant: "secondary" })}
            >
              Continue to posting →
            </Link>
          </div>
        )}
        {snapshot ? (
          <Workspace key={code} snapshot={snapshot} code={code} />
        ) : (
          <p className="muted" role="status">
            Loading build…
          </p>
        )}
        <Mcd1Credit>
          Numbers marked ≈ are estimates: damage and health follow a curve
          fitted to the wiki’s tables, before enchantments and other bonuses;
          the Gong of Weakening counts as 40%, a player’s figure.
        </Mcd1Credit>
      </main>
      <AppFooter />
    </>
  );
}

const START: Mcd1Target = { kind: "gear", slot: "melee" };
function Workspace({ snapshot, code }: { snapshot: Mcd1Snapshot; code?: string }) {
  const navigate = route.useNavigate();
  const link = useMemo(() => readShared(code), [code]);
  // A shared build can be changed on screen; it is saved only when asked.
  const [shared, setShared] = useState(link.build);
  const own = activeMcd1Build(snapshot.saved);
  const root = shared ?? own;
  const [selection, setSelection] = useState<{ buildId: string; id?: string }>();
  const variantIndex =
    selection?.buildId === root.id
      ? (root.variants?.findIndex(({ id }) => id === selection.id) ?? -1) + 1
      : 0;
  const variantId = variantIndex ? selection?.id : undefined;
  const build = selectMcd1Variant(root, variantId);
  const mobile = useSyncExternalStore(
    subscribeMobile,
    () => window.matchMedia("(max-width: 900px)").matches,
    () => false,
  );
  const [target, setTarget] = useState<Mcd1Target>(START);
  // True when the picker moved on by itself and should take the focus along.
  const [moved, setMoved] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [switcher, setSwitcher] = useState(false);
  const [panel, setPanel] = useState<"catalog" | "summary">(
    shared ? "summary" : "catalog",
  );
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 4000);
    return () => clearTimeout(timer);
  }, [message]);

  const changeRoot = (update: (build: Mcd1Build) => Mcd1Build) => {
    if (shared) setShared(update(shared));
    else getMcd1Store().update(own.id, update);
  };
  const change = (update: (build: Mcd1Build) => Mcd1Build) =>
    changeRoot((old) => updateMcd1Variant(old, variantId, update));
  const choose = (next: Mcd1Target) => {
    setMoved(false);
    setTarget(next);
    setSheet(true);
    setPanel("catalog");
  };
  const reset = () => {
    setMoved(false);
    setTarget(START);
  };
  /** Applies a choice, then opens the next empty slot of the same item. */
  const pick = (update: (build: Mcd1Build) => Mcd1Build, advance: boolean) => {
    change(update);
    const next = advance && nextMcd1Target(update(build), target);
    if (next) {
      setMoved(true);
      setTarget(next);
    }
  };
  const leaveShared = () => void navigate({ search: {}, replace: true });
  const newBuild = () => {
    getMcd1Store().add();
    if (code) leaveShared();
    reset();
  };
  const chooseVariant = (id?: string) => {
    setSelection({ buildId: root.id, id });
    reset();
  };
  const issues = mcd1BuildIssues(build);
  const title = targetTitle(build, target);
  const targetKey = `${build.id}:${variantId ?? "base"}:${JSON.stringify(target)}`;
  const pickerVisible = mobile ? sheet : panel === "catalog";
  const visibleTarget = pickerVisible ? target : undefined;
  const picker = (
    <Picker
      build={build}
      target={target}
      focus={moved ? (mobile ? "slot" : "search") : undefined}
      onTarget={choose}
      onPick={pick}
    />
  );
  return (
    <>
      {(snapshot.error ?? link.error) && (
        <div role="alert" className="save-error">
          {link.error ?? snapshot.error}
          {link.error && (
            <Button variant="ghost" size="sm" onPress={leaveShared}>
              Dismiss
            </Button>
          )}
        </div>
      )}
      <div className="build-view-controls">
        <div className="build-view-actions">
          {shared && (
            <>
              <Button
                variant="secondary"
                size="sm"
                onPress={() => {
                  getMcd1Store().add(shared);
                  leaveShared();
                }}
              >
                Save locally
              </Button>
              <Button size="sm" variant="ghost" onPress={leaveShared}>
                Back to my builds
              </Button>
            </>
          )}
          <Mcd1ShareButton
            compact={!!shared}
            root={root}
            build={build}
            variantIndex={variantId ? variantIndex : undefined}
          />
          <div className="build-variants-row">
            <BuildVariants
              build={root}
              selectedId={variantId}
              onSelect={chooseVariant}
              onAdd={() => {
                const added = addMcd1Variant(root, variantId);
                changeRoot(() => added.build);
                chooseVariant(added.variant.id);
                setMessage("Variant added");
              }}
              onRemove={() => {
                if (variantId)
                  changeRoot((old) => removeMcd1Variant(old, variantId));
                chooseVariant();
                setMessage("Variant deleted");
              }}
            />
          </div>
          <span role="status" className="muted">
            {message || (shared ? "Shared build" : "")}
          </span>
        </div>
        <ToggleButtonGroup
          className="build-panel-switcher"
          aria-label="Build panel"
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={[panel]}
          onSelectionChange={(keys) =>
            setPanel([...keys][0] === "summary" ? "summary" : "catalog")
          }
        >
          <ToggleButton id="catalog">Catalog</ToggleButton>
          <ToggleButton id="summary">Summary</ToggleButton>
        </ToggleButtonGroup>
      </div>
      <div className="build-workspace">
        <section className="loadout-pane" aria-label="Active loadout">
          <div className="build-heading">
            <div>
              <span className="eyebrow">
                Build<span className="accent">.</span>
              </span>
              <TextField
                aria-label="Loadout name"
                value={build.name}
                onChange={(name) => change((old) => ({ ...old, name }))}
              >
                <Input
                  className="build-name"
                  maxLength={80}
                  placeholder={
                    variantId
                      ? `Variant ${variantNumeral(variantIndex)} name`
                      : "Untitled loadout"
                  }
                />
              </TextField>
            </div>
            <Button
              isIconOnly
              variant="secondary"
              aria-label="Saved loadouts"
              onPress={() => setSwitcher(true)}
            >
              <FolderOpen size={18} />
            </Button>
            <Button
              isIconOnly
              variant="secondary"
              aria-label="New loadout"
              onPress={newBuild}
            >
              <Plus size={18} />
            </Button>
          </div>
          {issues.length > 0 && (
            <div className="build-compatibility-warning" role="status">
              <p>
                Some enchantments do not fit the current gear. Replace or clear
                them.
              </p>
              <ul>
                {issues.map((issue, index) => (
                  <li key={index}>{issue}</li>
                ))}
              </ul>
            </div>
          )}
          <Loadout
            key={variantId ?? "base"}
            build={build}
            target={visibleTarget}
            onTarget={choose}
            onChange={change}
          />
        </section>
        {panel === "catalog" && !mobile && (
          <section
            id="build-catalog-pane"
            key={targetKey}
            className="picker-pane"
            aria-label="Equipment picker"
            tabIndex={0}
          >
            <span className="eyebrow">
              CATALOG /{" "}
              {target.kind === "gear" || target.kind === "artifact"
                ? "EQUIPMENT"
                : target.kind === "roll"
                  ? "EFFECTS"
                  : "ENCHANTMENTS"}
            </span>
            <h2 className="picker-title">{title}</h2>
            {picker}
          </section>
        )}
        <section
          className={`picker-pane summary-pane${panel === "catalog" ? " summary-pane--mobile-only" : ""}`}
          aria-label="Build summary"
          tabIndex={mobile ? -1 : 0}
        >
          <Summary build={build} />
        </section>
      </div>
      <BuildSwitcher
        open={switcher}
        onClose={() => setSwitcher(false)}
        builds={snapshot.saved.builds}
        activeId={build.id}
        describeSlots={(saved) => `${mcd1FilledSlots(saved)} / 6 slots`}
        onSwitch={(id) => {
          getMcd1Store().select(id);
          if (code) leaveShared();
          reset();
        }}
        onNew={newBuild}
        onDuplicate={async (id) => {
          const saved = snapshot.saved.builds.find((entry) => entry.id === id);
          if (!saved) return;
          getMcd1Store().add({
            ...saved,
            name: `${saved.name.trim() || "Untitled loadout"} copy`.slice(0, 80),
          });
          if (code) leaveShared();
          reset();
        }}
        onDelete={async (id) => {
          getMcd1Store().remove(id);
          if (id === build.id) reset();
        }}
      />
      {mobile && (
        <Modal.Backdrop isOpen={sheet} onOpenChange={setSheet}>
          <Modal.Container placement="bottom" className="build-picker-sheet">
            <Modal.Dialog>
              <Modal.Header>
                <Modal.Heading>{title}</Modal.Heading>
                <Modal.CloseTrigger />
              </Modal.Header>
              <Modal.Body key={targetKey}>{picker}</Modal.Body>
              <Modal.Footer>
                <Button onPress={() => setSheet(false)}>Done</Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      )}
    </>
  );
}

