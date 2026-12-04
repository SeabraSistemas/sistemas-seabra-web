import { SubAbas } from '@/components/sanri/SubAbas';
import type { NavLink } from '@/components/sanri/PainelNav';

/** Metas 2027: o plano (página e slides) e o acompanhamento do semestre com o relatório. */
const LINKS_METAS: NavLink[] = [
  { href: '/sanri/metas', label: 'Plano', exato: true },
  { href: '/sanri/metas/acompanhamento', label: 'Acompanhamento' },
];

export default function MetasLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-5">
      <SubAbas links={LINKS_METAS} rotulo="Metas" />
      {children}
    </div>
  );
}
