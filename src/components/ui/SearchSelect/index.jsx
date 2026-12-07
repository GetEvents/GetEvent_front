"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import style from "./style.module.scss";

/**
 * Liste déroulante stylée (remplace un <select> natif dont la liste ouverte
 * ne se stylise pas). La valeur part dans le formulaire via un champ caché.
 * Clavier : flèches, Début/Fin, Entrée ou Espace pour choisir, Échap pour fermer.
 *
 * @param {{
 *   name: string,
 *   label: string,
 *   options: Array<{ value: string, label: string }>,
 *   defaultValue?: string,
 *   className?: string,
 * }} props
 */
export default function SearchSelect({
  name,
  label,
  options,
  defaultValue = "",
  className = "",
}) {
  const id = useId();
  const labelId = `${id}-label`;
  const listId = `${id}-list`;
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const listRef = useRef(null);
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const selected = options[selectedIndex];

  const openList = () => {
    setActive(selectedIndex);
    setOpen(true);
  };

  // Au clavier, le focus revient visiblement sur le champ ; après un clic,
  // sans contour (focusVisible n'est pas lu partout, sans conséquence).
  const close = (focusButton = true, visible = true) => {
    setOpen(false);
    if (focusButton) buttonRef.current?.focus({ focusVisible: visible });
  };

  const choose = (index, visible = true) => {
    setValue(options[index].value);
    close(true, visible);
  };

  // Focus sur la liste à l'ouverture, option active visible.
  useEffect(() => {
    if (!open) return;
    listRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    listRef.current
      ?.querySelector(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  // Clic en dehors : fermeture.
  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  const onButtonKeyDown = (event) => {
    if (["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key)) {
      event.preventDefault();
      openList();
    }
  };

  const onListKeyDown = (event) => {
    const last = options.length - 1;
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        setActive((index) => Math.min(last, index + 1));
        break;
      case "ArrowUp":
        event.preventDefault();
        setActive((index) => Math.max(0, index - 1));
        break;
      case "Home":
        event.preventDefault();
        setActive(0);
        break;
      case "End":
        event.preventDefault();
        setActive(last);
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        choose(active);
        break;
      case "Escape":
        event.preventDefault();
        close();
        break;
      case "Tab":
        close(false);
        break;
      default:
        break;
    }
  };

  return (
    <div ref={rootRef} className={`${style.root} ${className}`}>
      <span id={labelId} className={style.label}>
        {label}
      </span>
      <button
        ref={buttonRef}
        type="button"
        className={style.trigger}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-labelledby={`${labelId} ${id}-value`}
        onClick={() => (open ? close(true, false) : openList())}
        onKeyDown={onButtonKeyDown}
      >
        <span id={`${id}-value`} className={style.value}>
          {selected?.label}
        </span>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className={`${style.chevron} ${open ? style.chevronOpen : ""}`}
        />
      </button>
      <input type="hidden" name={name} value={value} />

      {open && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          tabIndex={-1}
          aria-labelledby={labelId}
          aria-activedescendant={`${id}-option-${active}`}
          className={style.list}
          onKeyDown={onListKeyDown}
        >
          {options.map((option, index) => {
            const isSelected = index === selectedIndex;
            return (
              <li
                key={option.value || "all"}
                id={`${id}-option-${index}`}
                data-index={index}
                role="option"
                aria-selected={isSelected}
                className={`${style.option} ${index === active ? style.optionActive : ""} ${isSelected ? style.optionSelected : ""}`}
                onPointerEnter={() => setActive(index)}
                onClick={() => choose(index, false)}
              >
                <span>{option.label}</span>
                {isSelected && <Check size={15} aria-hidden="true" />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
