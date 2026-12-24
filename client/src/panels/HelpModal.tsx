import type { CSSProperties, ReactNode } from 'react';
import { LIFT_FEE } from '../../../shared/queries.ts';
import { DEFAULT_SETTINGS, PLAYER_COLORS } from '../../../shared/types.ts';
import { Art } from '../art/index.tsx';
import coins from '../lobby/skin/office-coins.svg';
import deal from '../lobby/skin/office-deal.svg';
import dice from '../lobby/skin/office-dice.svg';
import floors from '../lobby/skin/office-floors.svg';
import house from '../lobby/skin/office-house.svg';
import lastLight from '../lobby/skin/office-last.svg';
import notice from '../lobby/skin/office-notice.svg';
import { useL, useMoney, useMySeat, useStore } from '../store.ts';
import { Modal } from '../ui/index.tsx';
import './help.css';

/** Text between stars is printed bold. */
const bold = (text: string) => text.split('*').map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part));

/** The enamel sign with the house rules from the entrance hall. */
export function HelpModal({ onClose }: { onClose: () => void }) {
  const L = useL();
  const M = useMoney();
  const s = useStore((st) => st.room?.settings) ?? DEFAULT_SETTINGS;
  const color = PLAYER_COLORS[useMySeat()?.color ?? 'yellow'];
  const rules: { pic: ReactNode; title: string; text: (string | false)[] }[] = [
    {
      pic: <img src={dice} alt="" />, title: L('Your turn', 'შენი სვლა'), text: [
        L('Roll the dice and walk. *A double* means another roll.', 'გააგორე კამათელი და იარე. *წყვილზე* კიდევ აგორებ.'),
        s.salary > 0 && L(`Passing Start brings *${M(s.salary)}*.`, `სტარტის გავლაზე იღებ: *${M(s.salary)}*.`),
      ],
    },
    {
      pic: <span className="gp-house" style={{ '--c': color } as CSSProperties}><img src={house} alt="" /><i /></span>, title: L('Buying', 'ყიდვა'), text: [
        L('Stopped on a free square? *Buy it.* Whoever stops there later *pays you rent*.', 'თავისუფალ უჯრაზე გაჩერდი? *იყიდე.* ვინც მერე იქ გაჩერდება, *ქირას გიხდის*.'),
        s.auction && L('What you do not buy goes to *auction*.', 'რასაც არ იყიდი, *აუქციონზე* გადის.'),
      ],
    },
    {
      pic: <img src={floors} alt="" />, title: L('Sets and floors', 'კომპლექტი და სართული'), text: [
        L('Collect *every square of one colour* and build floors on them. More floors, more rent.', 'შეაგროვე *ერთი ფერის ყველა უჯრა* და ააშენე სართულები. მეტი სართული, მეტი ქირა.'),
      ],
    },
    {
      pic: <><span className="gp-art"><Art id="lift" /></span><img src={dice} alt="" className="small" /></>, title: L('The lift', 'ლიფტი'), text: [
        L(`Stuck? Roll *a double*, pay *${M(LIFT_FEE)}* or use a lift card.`, `გაიჭედე? გააგორე *წყვილი*, გადაიხადე *${M(LIFT_FEE)}* ან გამოიყენე ლიფტის ბარათი.`),
        L('Three doubles in a row also take you there.', 'ზედიზედ მესამე წყვილიც აქ მოგიყვანს.'),
      ],
    },
    {
      pic: <><span className="gp-art"><Art id="holiday" /></span>{s.holidayCash && <img src={coins} alt="" className="small" />}</>, title: L('Day off', 'შვებულება'), text: [
        s.holidayCash
          ? L('Collect the *taxes and fees* that have piled up there, then *miss a turn*.', 'იღებ აქ დაგროვილ *გადასახადებსა და ჯარიმებს* და *ერთ სვლას გამოტოვებ*.')
          : L('You rest and *miss a turn*.', 'ისვენებ და *ერთ სვლას გამოტოვებ*.'),
      ],
    },
    {
      pic: <img src={deal} alt="" />, title: L('Deals', 'გარიგებები'), text: [
        L('Swap squares, cash and lift cards *with anyone, at any time*.', 'გაცვალე უჯრები, ფული და ლიფტის ბარათები, *ვისთანაც გინდა და როცა გინდა*.'),
      ],
    },
    {
      pic: <><span className="gp-art"><Art id="phone" /></span>{s.notices && <img src={notice} alt="" className="paper" />}</>, title: L('Messages and notices', 'მესიჯი და განცხადება'), text: [
        L('Phone and chat squares send you *a message*: do what it says.', 'ტელეფონისა და ჩატის უჯრებზე *მესიჯი* მოგდის: რაც წერია, ის სრულდება.'),
        s.notices && L('Every *fourth round* a notice changes one rule.', 'ყოველ *მეოთხე წრეზე* განცხადება ერთ წესს ცვლის.'),
      ],
    },
    {
      pic: <img src={lastLight} alt="" />, title: L('Winning', 'მოგება'), text: [
        s.mortgage
          ? L('Below zero? *Sell floors, mortgage or make a deal*, or you go bankrupt.', 'მინუსში ხარ? *გაყიდე სართულები, დააგირავე ან გაურიგდი*, თორემ კოტრდები.')
          : L('Below zero? *Sell floors or make a deal*, or you go bankrupt.', 'მინუსში ხარ? *გაყიდე სართულები ან გაურიგდი*, თორემ კოტრდები.'),
        s.maxRounds
          ? L(`After *${s.maxRounds} rounds* the richest player wins.`, `*${s.maxRounds} წრის* შემდეგ ყველაზე მდიდარი იგებს.`)
          : L('*The last one left wins.*', '*ვინც ბოლოს დარჩება, ის იგებს.*'),
      ],
    },
  ];
  return (
    <Modal className="gp-sign" width={1360} title={L('How to play', 'როგორ ვითამაშოთ')} onClose={onClose}>
      <p className="gp-keys"><kbd>Space</kbd> {L('presses the main button', 'მთავარი ღილაკი')}</p>
      <ol>
        {rules.map((r) => (
          <li key={r.title}>
            <span className="gp-pic" aria-hidden="true">{r.pic}</span>
            <h3>{r.title}</h3>
            {r.text.map((p) => p && <p key={p}>{bold(p)}</p>)}
          </li>
        ))}
      </ol>
    </Modal>
  );
}
