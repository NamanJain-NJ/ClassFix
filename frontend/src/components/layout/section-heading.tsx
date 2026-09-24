export function SectionHeading({
  eyebrow,
  title,
  description,
  id,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  id?: string;
}) {
  return (
    <div className="max-w-2xl">
      {eyebrow ? (
        <p className="text-xs sm:text-sm font-bold tracking-wider text-primary uppercase">{eyebrow}</p>
      ) : null}
      <h2 id={id} className="mt-2 text-2xl font-bold tracking-tight text-balance sm:text-3xl lg:text-4xl text-foreground">
        {title}
      </h2>
      {description ? (
        <p className="mt-3.5 text-base sm:text-lg leading-relaxed text-muted-foreground">{description}</p>
      ) : null}
    </div>
  );
}
