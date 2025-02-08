export function PalmTree({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 100 100"
      className={className}
      style={{ fill: 'currentColor' }}
    >
      <path d="M50,90 C50,90 45,60 45,50 C45,40 50,30 50,30 C50,30 55,40 55,50 C55,60 50,90 50,90 Z" />
      <path d="M50,30 C50,30 40,25 30,35 C20,45 25,20 35,15 C45,10 50,30 50,30 Z" />
      <path d="M50,30 C50,30 60,25 70,35 C80,45 75,20 65,15 C55,10 50,30 50,30 Z" />
      <path d="M50,40 C50,40 40,35 25,38 C10,41 20,25 35,25 C50,25 50,40 50,40 Z" />
      <path d="M50,40 C50,40 60,35 75,38 C90,41 80,25 65,25 C50,25 50,40 50,40 Z" />
    </svg>
  );
}
