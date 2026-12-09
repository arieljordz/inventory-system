import React, { useEffect, useId, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { LuSearch, LuX, LuPackage, LuLayers } from "react-icons/lu";
import { getProducts } from "../services/productService";
import { getAllItems } from "../services/itemService";
import { useDebounce } from "../hooks/useDebounce";

const LIMIT = 5;

/**
 * Topbar search: jump to a product or item by name or SKU. Picking a result
 * opens its list page filtered to that name. Ctrl+K / Cmd+K focuses it; on
 * phones it opens from an icon button over the topbar.
 */
const GlobalSearch = () => {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const listId = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false); // phone overlay
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState([]);
  const [active, setActive] = useState(-1);
  const debounced = useDebounce(query.trim(), 300);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setExpanded(true);
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (expanded) inputRef.current?.focus();
  }, [expanded]);

  useEffect(() => {
    if (!debounced) {
      setResults([]);
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    Promise.allSettled([
      getProducts({ page: 1, limit: LIMIT, search: debounced }),
      getAllItems({ page: 1, limit: LIMIT, search: debounced }),
    ]).then(([p, i]) => {
      if (cancelled) return;
      const products = p.status === "fulfilled" ? p.value.data?.products ?? [] : [];
      const items = i.status === "fulfilled" ? i.value.data?.items ?? [] : [];
      setResults([
        ...products.map((r) => ({ ...r, kind: "product" })),
        ...items.map((r) => ({ ...r, kind: "item" })),
      ]);
      setActive(-1);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [debounced]);

  const reset = () => {
    setQuery("");
    setResults([]);
    setOpen(false);
    setExpanded(false);
    inputRef.current?.blur();
  };

  const pick = (r) => {
    navigate(`/${r.kind === "product" ? "products" : "items"}?search=${encodeURIComponent(r.name)}`);
    reset();
  };

  const onKeyDown = (e) => {
    if (e.key === "Escape") return reset();
    if (!results.length) return undefined;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => (a + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (a <= 0 ? results.length - 1 : a - 1));
    } else if (e.key === "Enter" && active >= 0) {
      e.preventDefault();
      pick(results[active]);
    }
    return undefined;
  };

  const showPanel = open && query.trim().length > 0;
  const groups = [
    { kind: "product", label: "Products", icon: LuPackage },
    { kind: "item", label: "Items", icon: LuLayers },
  ];

  return (
    <>
      <button
        type="button"
        className="app-icon-btn borderless d-md-none ms-auto"
        aria-label="Search products and items"
        onClick={() => setExpanded(true)}
      >
        <LuSearch aria-hidden="true" />
      </button>

      <div className={`global-search ${expanded ? "is-expanded" : ""}`}>
        <div className="global-search-field">
          <LuSearch aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            className="form-control"
            placeholder="Search products and items"
            aria-label="Search products and items"
            role="combobox"
            aria-expanded={showPanel}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 150)}
            onKeyDown={onKeyDown}
          />
          <kbd className="global-search-kbd d-none d-lg-inline">Ctrl K</kbd>
          {expanded && (
            <button type="button" className="dt-search-clear d-md-none" aria-label="Close search" onClick={reset}>
              <LuX aria-hidden="true" />
            </button>
          )}
        </div>

        {showPanel && (
          <div className="global-search-panel" id={listId} role="listbox" aria-label="Search results">
            {loading && !results.length && <div className="global-search-note">Searching…</div>}
            {!loading && debounced && !results.length && (
              <div className="global-search-note">No products or items match “{debounced}”.</div>
            )}
            {groups.map((group) => {
              const { kind, label } = group;
              const rows = results.map((r, idx) => ({ r, idx })).filter(({ r }) => r.kind === kind);
              if (!rows.length) return null;
              return (
                <div key={kind} role="group" aria-label={label}>
                  <div className="global-search-group">{label}</div>
                  {rows.map(({ r, idx }) => (
                    <div
                      key={`${kind}-${r._id}`}
                      id={`${listId}-${idx}`}
                      role="option"
                      aria-selected={idx === active}
                      className={`global-search-option ${idx === active ? "is-active" : ""}`}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => pick(r)}
                      onMouseEnter={() => setActive(idx)}
                    >
                      <group.icon className="text-body-secondary flex-shrink-0" aria-hidden="true" />
                      <span className="min-w-0 flex-grow-1">
                        <span className="d-block text-truncate">{r.name}</span>
                        <span className="d-block small text-body-secondary text-truncate">
                          {[r.sku?.toUpperCase(), r.variant].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                      <span className="small text-body-secondary text-nowrap">
                        {Number(r.quantity ?? 0).toLocaleString()} {r.unit || "pcs"}
                      </span>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
};

export default GlobalSearch;
