"use client";

import { useState, useTransition } from "react";
import { favouriteAction } from "@/app/actions";

export function FavouriteButton({ itemKey, initial }: { itemKey: string; initial: boolean }) {
  const [fav, setFav] = useState(initial);
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const result = await favouriteAction(itemKey);
          if (result !== null) setFav(result);
        })
      }
      aria-pressed={fav}
      aria-label={fav ? "Remove from favourites" : "Add to favourites"}
      className="text-2xl leading-none disabled:opacity-50"
    >
      {fav ? "⭐" : "☆"}
    </button>
  );
}
