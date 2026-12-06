import * as React from "react"

import { cn } from "@/lib/utils"

function Textarea({
  className,
  ...props
}) {
  return (
    (<textarea
      data-slot="textarea"
      className={cn(
        "border-input placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/25 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive flex field-sizing-content min-h-16 w-full rounded-xl border bg-background/60 px-3 py-2 text-base shadow-none transition-colors outline-none focus-visible:ring-4 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm hover:border-primary/40",
        className
      )}
      {...props} />)
  );
}

export { Textarea }
