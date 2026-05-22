import type { SVGProps, ReactNode } from "react";

export function SvgIcon(props: SVGProps<SVGSVGElement> & { children: ReactNode }) {
  const { children, ...rest } = props;
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden width={22} height={22} {...rest}>
      {children}
    </svg>
  );
}

export function IconHome() {
  return (
    <SvgIcon>
      <path d="M12 5.69 19 11.5V21h-5v-6H10v6H5v-9.5L12 5.69zm0 2L7 13.2V19h2v-5h6v5h2v-5.8L12 7.69z" />
    </SvgIcon>
  );
}

export function IconSearch() {
  return (
    <SvgIcon>
      <path d="M10 3a7 7 0 015.6 11.2l4.3 4.3-1.4 1.4-4.3-4.3A7 7 0 114 10a7 7 0 017-7zm0 2a5 5 0 100 10 5 5 0 000-10z" />
    </SvgIcon>
  );
}

export function IconBell() {
  return (
    <SvgIcon>
      <path d="M12 22a2.5 2.5 0 002.45-2H9.55A2.5 2.5 0 0012 22zm9-9V10a9 9 0 10-18 0v3l-2 2v1h22v-1l-2-2zm-2-.17V10a7 7 0 1114 0v2.83L19.83 17H4.17L2 14.83V10a7 7 0 1114 0v4.83L17.83 17h2z" />
    </SvgIcon>
  );
}

export function IconMail() {
  return (
    <SvgIcon>
      <path d="M20 4H4v16h16V4zm-2 2v.43l-8 5-8-5V6h16zm0 11H6v-9.2l6 3.75 6-3.75V17z" />
    </SvgIcon>
  );
}

export function IconSparkles() {
  return (
    <SvgIcon>
      <path d="M9 2l1.2 4L14 8l-3.8 2L9 14l-1.2-4L4 8l3.8-2L9 2zm9 13l-.6 2.8L19 17l-1.4 1.2.6 2.8-2.4-1.6L13.8 21l.6-2.8L12 17l3.8-2L18 15z" />
    </SvgIcon>
  );
}

export function IconBookmark() {
  return (
    <SvgIcon>
      <path d="M5 3h14v17.5l-7-5-7 5V3zm2 2v12.764l5-3.57 5 3.57V5H7z" />
    </SvgIcon>
  );
}

export function IconUser() {
  return (
    <SvgIcon>
      <path d="M12 11a4 4 0 100-8 4 4 0 000 8zm0 2c5 0 9 2.24 9 5v3H3v-3c0-2.76 4-5 9-5zm0 2c-3.31 0-6.76.93-7 2.12V18h14v-.88c-.24-1.19-3.69-2.12-7-2.12z" />
    </SvgIcon>
  );
}

export function IconDots() {
  return (
    <SvgIcon>
      <path d="M5 13.5a1.5 1.5 0 110-3 1.5 1.5 0 010 3zm7 0a1.5 1.5 0 110-3 1.5 1.5 0 010 3zm7 0a1.5 1.5 0 110-3 1.5 1.5 0 010 3z" />
    </SvgIcon>
  );
}

export function IconLogoX() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" width={26} height={26} aria-hidden>
      <path d="M18.244 3H21l-7.065 8.074L21 21h-5.488l-4.616-5.397L7.146 21H4l7.566-8.627L4 3h5.659l4.078 4.743L18.244 3zM16.674 18.957h2.089L9.082 5.087H6.839l9.835 13.87z" />
    </svg>
  );
}

export function IconChat() {
  return (
    <SvgIcon>
      <path d="M4 5h16v11H9l-4 4v-4H4V5zm2 2v7h3v3l3-3h9V7H6z" />
    </SvgIcon>
  );
}
