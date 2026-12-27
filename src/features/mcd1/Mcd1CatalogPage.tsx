import { Button } from "@heroui/react";
import { getRouteApi, Link } from "@tanstack/react-router";
import { SearchX } from "lucide-react";
import { useMemo, type ReactNode } from "react";
import { AppFooter } from "../../components/AppFooter";
import { AppHeader } from "../../components/AppHeader";
import { CategoryFilters } from "../collection/components/CategoryFilters";
import { FilterToolbar } from "../collection/components/FilterToolbar";
import { mcd1TierEffect } from "./mcd1.build";
import {
  MCD1_CATEGORIES,
  mcd1Catalog,
  mcd1CategoryTotals,
  mcd1Fits,
  type Mcd1CatalogFilters,
} from "./mcd1.catalog";
import { Mcd1Credit } from "./Mcd1Credit";
import {
  Art,
  builtInEnchantments,
  FilterCheckbox,
  Properties,
  Stats,
} from "./Mcd1Parts";
import "./mcd1.css";

const route = getRouteApi("/mcd1/catalog");

export function Mcd1CatalogPage() {
  const filters = route.useSearch();
  const navigate = route.useNavigate();
  const { category, q, unique, soul } = filters;
  const { items, enchantments } = useMemo(
    () => mcd1Catalog({ category, q, unique, soul }),
    [category, q, unique, soul],
  );
  const change = (patch: Mcd1CatalogFilters) =>
    void navigate({
      search: (old) => ({ ...old, ...patch }),
      replace: true,
      resetScroll: false,
    });
  return (
    <>
      <AppHeader active="collection" />
      <main id="main" className="shell collection-main mcd1-catalog">
        <div className="catalog-body">
          <div className="catalog-heading">
            <div>
              <h1>
                Catalog<span className="accent">.</span>
              </h1>
              <p className="muted">
                Weapons, armor, artifacts and enchantments of Minecraft Dungeons 1.
              </p>
            </div>
          </div>
          <div className="mcd1-categories">
            <CategoryFilters
              categories={mcd1CategoryTotals}
              selected={category}
              onSelect={(value) =>
                change({
                  category: MCD1_CATEGORIES.find((entry) => entry === value),
                })
              }
            />
          </div>
          <FilterToolbar
            searchLabel="Search catalog"
            searchPlaceholder="Search items, types, enchantments…"
            searchValue={q ?? ""}
            onSearch={(value) => change({ q: value || undefined })}
            filters={[]}
            searchActions={
              <div className="mcd1-item-filters" role="group" aria-label="Show only">
                <FilterCheckbox
                  label="Unique"
                  checked={!!unique}
                  onChange={(value) => change({ unique: value || undefined })}
                />
                <FilterCheckbox
                  label="Soul"
                  checked={!!soul}
                  onChange={(value) => change({ soul: value || undefined })}
                />
              </div>
            }
          />
          {items.length + enchantments.length > 0 ? (
            <div className="item-grid" aria-label="Catalog items">
              {items.map((item) => (
                <Card
                  key={item.slug}
                  id={item.slug}
                  filters={filters}
                  name={item.name}
                  kind={item.slot === "artifact" ? "Artifact" : item.family}
                  image={item.image}
                  icons={builtInEnchantments(item)}
                >
                  {item.stats ? (
                    <Stats item={item} />
                  ) : (
                    <Properties item={item} />
                  )}
                </Card>
              ))}
              {enchantments.map((entry) => (
                <Card
                  key={entry.key}
                  id={entry.key}
                  filters={filters}
                  name={entry.entry.name}
                  kind={mcd1Fits(entry)}
                  image={entry.entry.image}
                >
                  <p className="mcd1-properties">
                    {mcd1TierEffect(entry.entry, 3) || entry.entry.description}
                  </p>
                </Card>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <SearchX size={32} strokeWidth={1.3} />
              <h3>No items found</h3>
              <p>Try another search or give your filters a little room.</p>
              <Button
                variant="secondary"
                onPress={() =>
                  change({
                    q: undefined,
                    category: undefined,
                    unique: undefined,
                    soul: undefined,
                  })
                }
              >
                Clear filters
              </Button>
            </div>
          )}
          <Mcd1Credit />
        </div>
      </main>
      <AppFooter />
    </>
  );
}

function Card({
  id,
  filters,
  name,
  kind,
  image,
  icons = [],
  children,
}: {
  id: string;
  /** Kept with the visit, so "Back to catalog" returns to the same list. */
  filters: Mcd1CatalogFilters;
  name: string;
  kind: string;
  image: string | null;
  icons?: { slug: string; name: string; image: string | null }[];
  children: ReactNode;
}) {
  return (
    <article className="item-card" aria-label={name}>
      <Link
        to="/mcd1/catalog/$slug"
        params={{ slug: id }}
        state={{ mcd1Filters: filters }}
        className="item-content"
      >
        <div className="item-top">
          <span>{kind}</span>
        </div>
        <span className="item-art">
          <Art item={{ image }} />
        </span>
        <h3 className="item-name">{name}</h3>
        <div className="mcd1-card-facts">{children}</div>
      </Link>
      {icons.length > 0 && (
        <span className="mcd1-built-in-icons">
          {icons.map((entry) => (
            <span
              key={entry.slug}
              role="img"
              className="picker-unique-icon"
              aria-label={`Built in: ${entry.name}`}
              title={entry.name}
            >
              <Art item={entry} />
            </span>
          ))}
        </span>
      )}
    </article>
  );
}
