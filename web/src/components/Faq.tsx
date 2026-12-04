import { Card } from "./ui";

interface Item {
  q: string;
  a: string;
}

const SECTIONS: { title: string; items: Item[] }[] = [
  {
    title: "Your data and privacy",
    items: [
      {
        q: "Where is my data stored?",
        a: "Only in this browser, on this device. finfin has no accounts and no server database, and by default nothing you enter is sent anywhere. finfin never stores your data: it lives on your device. The only thing that ever leaves it is the optional AI summary, described below.",
      },
      {
        q: "Does finfin connect to my bank?",
        a: "No. You type in your balances yourself once a month. finfin never asks for bank logins, account numbers or statements.",
      },
      {
        q: "What if I clear my browser data or switch devices?",
        a: "Your data is lost unless you have a backup, because it only exists in this browser. Make one under Settings, in Backup and restore, and restore it on any device from the same place. finfin reminds you to back up after each check-in.",
      },
      {
        q: "How does the backup work, and is it safe?",
        a: "You choose a passphrase and finfin makes a single encrypted file (AES-256, with the key made from your passphrase on your device). The file never leaves your device unless you move it. Nobody can open it without the passphrase, including us, and we can't recover a forgotten one, so keep it safe. Backups don't include the AI switch, so restoring never turns AI on. Restoring replaces what's on the device, and finfin tells you what will be replaced before it does.",
      },
      {
        q: "Will AI see my numbers?",
        a: "Only if you turn on the AI summary on the Settings tab. It is off by default. When it is on, the recap's account and goal names and the amounts shown in it are sent to finfin's server, which passes them to an AI service and stores and logs nothing. Notes you write, your other months and your full history are never sent, and emails, phone numbers, NRIC/FIN and long digit runs in names are removed first. Turn the switch off and nothing is sent.",
      },
      {
        q: "Can the AI make up numbers?",
        a: "finfin calculates every figure. The AI only rewrites them into friendlier sentences, and finfin checks that every dollar amount and percentage in its answer matches a calculated figure. If anything doesn't match, if it sounds like investment advice, or if the AI can't be reached, you see the standard recap instead.",
      },
      {
        q: "How do I delete everything?",
        a: "Settings, then \"Your data on this device\", then \"Delete everything\". It removes every account, balance, goal, note and setting from this device after you confirm. Make a backup first if you might want it back.",
      },
      {
        q: "What is the sample data?",
        a: "A made-up profile with nine months of balances and three goals, so you can look around without entering your own numbers. Choose \"Try with sample data\" on the first screen. A banner reminds you it's not real, and \"Clear it and start my own\" removes it. It can only be loaded when the device has no data, so it can never overwrite yours.",
      },
    ],
  },
  {
    title: "Using finfin",
    items: [
      {
        q: "What is net worth?",
        a: "Everything you own minus everything you owe. Bank balances, investments and other assets are added up. Credit cards and loans are subtracted.",
      },
      {
        q: "Why do I enter cards and loans as a positive number?",
        a: "You type the amount you owe, for example 500 if you owe $500. finfin counts it as negative for you.",
      },
      {
        q: "What can I type in an amount box?",
        a: "Digits and up to two decimal places, such as 1200 or 1200.50. Symbols, commas and letters are removed as you type.",
      },
      {
        q: "Do I have to check in every month?",
        a: "No. If you skip a month it stays empty and finfin doesn't fill it in. Changes are compared with the last month you did enter, and the dashboard says which month that was.",
      },
      {
        q: "Why is every account in the monthly form?",
        a: "So you never add the same account twice. Each box starts with that account's last amount, and you only change what moved. Leave a box empty to skip that account for the month.",
      },
      {
        q: "My bank isn't in the list.",
        a: "Pick \"Other\" in the list and type its name. The list is a fixed set of Singapore banks, digital banks, brokerages, robo-advisors, crypto exchanges, cards and loans.",
      },
      {
        q: "Can I see the intro again?",
        a: "Yes. Click the finfin logo at the top left. The intro shows by itself only the first time you open finfin on a device. finfin remembers that in your browser's storage, separate from your financial data, so deleting your data doesn't bring it back.",
      },
      {
        q: "Is CPF supported?",
        a: "Not yet. It may be added later as an optional account type that you type in yourself.",
      },
    ],
  },
  {
    title: "Recap",
    items: [
      {
        q: "What is the recap?",
        a: "A short summary after each check-in: what changed since the last month you entered, your biggest mover, how each goal is doing, and one suggestion. Every number in it is calculated by finfin from your own balances.",
      },
      {
        q: "Why does finfin ask \"What happened?\"",
        a: "When an account moves by more than both limits in a month, it asks so you can leave yourself a note. The default limits are 10% and $500, and you can change them on the Settings tab. Your note is saved on this device and appears in that account's history.",
      },
      {
        q: "Why does the recap say an account wasn't entered?",
        a: "If you entered an account last time but left it blank this month, your net worth can look lower than it really is. The recap points that out so you can go back and fill it in.",
      },
    ],
  },
  {
    title: "Goals",
    items: [
      {
        q: "Which accounts count toward a goal?",
        a: "The ones you tick, for each goal. Progress is the latest balance of each ticked account, times the share you gave that goal.",
      },
      {
        q: "Can one account count toward two goals?",
        a: "Yes, by splitting it. Give each goal a percentage of the account, for example 60% to your emergency fund and 40% to a holiday. The shares of one account should add up to 100% or less, so the same money is never counted twice. The Alignment page shows every split and fixes mistakes.",
      },
      {
        q: "What does the Alignment page tell me?",
        a: "Which account feeds which goal, how much of your savings isn't assigned to any goal, and whether your savings are growing fast enough to fund all your goals together. It adds up what each unfinished goal needs per month and compares that total with your recent pace.",
      },
      {
        q: "How does finfin decide if I'm on track?",
        a: "It works out how much you need to add each month to reach the target by your date, and compares that with your recent pace: the average monthly change over your last six months of check-ins. Pace at or above what's needed is on track, 20% or more above it is ahead, and below it is behind. It needs two check-ins to judge the pace. These are plain calculations, not AI guesses.",
      },
      {
        q: "Is this financial advice?",
        a: "No. finfin shows your own numbers and simple projections. It is general information, not financial advice.",
      },
    ],
  },
];

export default function Faq() {
  return (
    <div className="space-y-4">
      <h2 className="text-base font-semibold">FAQ</h2>
      {SECTIONS.map((s) => (
        <Card key={s.title}>
          <h3 className="mb-1 text-sm font-semibold text-slate-500">{s.title}</h3>
          <div className="divide-y divide-slate-100">
            {s.items.map((i) => (
              <details key={i.q} className="group py-3">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium">
                  {i.q}
                  <span className="text-slate-400 transition-transform group-open:rotate-90" aria-hidden>
                    ▸
                  </span>
                </summary>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{i.a}</p>
              </details>
            ))}
          </div>
        </Card>
      ))}
    </div>
  );
}
