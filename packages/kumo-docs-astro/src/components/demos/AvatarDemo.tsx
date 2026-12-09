import { Avatar } from "@cloudflare/kumo";
import { BuildingsIcon, UserIcon } from "@phosphor-icons/react";

const SAMPLE_AVATAR_A = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
    <defs>
      <linearGradient id="g1" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#f6821f"/>
        <stop offset="100%" stop-color="#ea580c"/>
      </linearGradient>
    </defs>
    <rect width="96" height="96" fill="url(#g1)"/>
    <circle cx="48" cy="36" r="16" fill="#fff" fill-opacity="0.92"/>
    <path d="M20 84c4-18 16-26 28-26s24 8 28 26" fill="#fff" fill-opacity="0.92"/>
  </svg>`,
)}`;

const SAMPLE_AVATAR_B = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
    <defs>
      <linearGradient id="g2" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#2563eb"/>
        <stop offset="100%" stop-color="#0284c7"/>
      </linearGradient>
    </defs>
    <rect width="96" height="96" fill="url(#g2)"/>
    <circle cx="48" cy="36" r="16" fill="#fff" fill-opacity="0.92"/>
    <path d="M20 84c4-18 16-26 28-26s24 8 28 26" fill="#fff" fill-opacity="0.92"/>
  </svg>`,
)}`;

export function AvatarHeroDemo() {
  return (
    <div className="flex flex-wrap items-center gap-4">
      <Avatar aria-label="Ada Lovelace" size="lg">
        <Avatar.Image src={SAMPLE_AVATAR_A} />
        <Avatar.Fallback>AL</Avatar.Fallback>
      </Avatar>
      <Avatar aria-label="Grace Hopper" size="lg">
        <Avatar.Fallback>GH</Avatar.Fallback>
      </Avatar>
      <Avatar aria-label="Guest user" size="lg" variant="subtle">
        <Avatar.Fallback>
          <UserIcon aria-hidden="true" />
        </Avatar.Fallback>
      </Avatar>
      <Avatar
        aria-label="Cloudflare workspace"
        size="lg"
        shape="rounded"
        variant="brand"
      >
        <Avatar.Fallback>
          <BuildingsIcon aria-hidden="true" />
        </Avatar.Fallback>
      </Avatar>
    </div>
  );
}

export function AvatarSizesDemo() {
  const sizes = ["xs", "sm", "base", "lg", "xl"] as const;
  return (
    <div className="flex flex-wrap items-center gap-4">
      {sizes.map((size) => (
        <div key={size} className="flex flex-col items-center gap-1.5">
          <Avatar aria-label={`Size ${size}`} size={size}>
            <Avatar.Fallback>AL</Avatar.Fallback>
          </Avatar>
          <span className="text-xs text-kumo-subtle">{size}</span>
        </div>
      ))}
    </div>
  );
}

export function AvatarShapesVariantsDemo() {
  return (
    <div className="flex flex-wrap items-center gap-6">
      <div className="flex items-center gap-2">
        <Avatar aria-label="Default circle" variant="default">
          <Avatar.Fallback>DF</Avatar.Fallback>
        </Avatar>
        <Avatar aria-label="Subtle circle" variant="subtle">
          <Avatar.Fallback>SB</Avatar.Fallback>
        </Avatar>
        <Avatar aria-label="Brand circle" variant="brand">
          <Avatar.Fallback>BR</Avatar.Fallback>
        </Avatar>
      </div>
      <div className="flex items-center gap-2">
        <Avatar aria-label="Default rounded" shape="rounded" variant="default">
          <Avatar.Fallback>CF</Avatar.Fallback>
        </Avatar>
        <Avatar aria-label="Subtle rounded" shape="rounded" variant="subtle">
          <Avatar.Fallback>WK</Avatar.Fallback>
        </Avatar>
        <Avatar aria-label="Brand rounded" shape="rounded" variant="brand">
          <Avatar.Fallback>R2</Avatar.Fallback>
        </Avatar>
      </div>
    </div>
  );
}

export function AvatarFallbackDemo() {
  return (
    <div className="flex flex-wrap items-center gap-4">
      <Avatar aria-label="Loaded image" size="lg">
        <Avatar.Image src={SAMPLE_AVATAR_B} />
        <Avatar.Fallback>GH</Avatar.Fallback>
      </Avatar>
      <Avatar aria-label="Broken image falls back to initials" size="lg">
        <Avatar.Image src="/does-not-exist.png" />
        <Avatar.Fallback>LT</Avatar.Fallback>
      </Avatar>
      <Avatar aria-label="Icon fallback" size="lg" variant="subtle">
        <Avatar.Fallback>
          <UserIcon aria-hidden="true" />
        </Avatar.Fallback>
      </Avatar>
    </div>
  );
}

export function AvatarGroupDemo() {
  const members = [
    { name: "Ada Lovelace", initials: "AL", src: SAMPLE_AVATAR_A },
    { name: "Grace Hopper", initials: "GH", src: SAMPLE_AVATAR_B },
    { name: "Linus Torvalds", initials: "LT" },
    { name: "Margaret Hamilton", initials: "MH" },
    { name: "Ken Thompson", initials: "KT" },
    { name: "Barbara Liskov", initials: "BL" },
  ];

  return (
    <div className="flex flex-col gap-4">
      <Avatar.Group aria-label="Collaborators" max={4} size="base">
        {members.map((member) => (
          <Avatar key={member.name} aria-label={member.name}>
            {member.src ? <Avatar.Image src={member.src} /> : null}
            <Avatar.Fallback>{member.initials}</Avatar.Fallback>
          </Avatar>
        ))}
      </Avatar.Group>
      <Avatar.Group aria-label="Workspaces" max={3} size="sm" shape="rounded">
        <Avatar aria-label="Workers" variant="brand">
          <Avatar.Fallback>WK</Avatar.Fallback>
        </Avatar>
        <Avatar aria-label="Pages">
          <Avatar.Fallback>PG</Avatar.Fallback>
        </Avatar>
        <Avatar aria-label="R2 Storage" variant="subtle">
          <Avatar.Fallback>R2</Avatar.Fallback>
        </Avatar>
        <Avatar aria-label="D1 Database">
          <Avatar.Fallback>D1</Avatar.Fallback>
        </Avatar>
        <Avatar aria-label="Queues">
          <Avatar.Fallback>QU</Avatar.Fallback>
        </Avatar>
      </Avatar.Group>
    </div>
  );
}
