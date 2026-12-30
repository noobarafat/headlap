/** An invented roofing company with 46 quotes nobody has followed up on. People, addresses and replies are made up. */
import type { Day, Draft, Rules } from '../engine/types.ts'
import { addDays } from '../engine/dates.ts'

export const SAMPLE_RULES: Partial<Rules> = {
  company: 'Two Ladders Roofing',
  owner: 'Dale',
  phone: '(614) 555-0142',
  address: '18 Sample Street, Columbus, OH 43000',
}
/** Stands in for the address of a company the demo was made for. */
export const YOUR_ADDRESS = 'your postal address'

/** [follow-ups they had received, days they took, what they wrote] */
type Answer = [after: number, wait: number, text: string]
/** What the owner did about it, only used when the month is played on its own. */
type Owner = [wait: number, does: 'win' | 'lose' | 'resume', why?: string]
interface Person {
  name: string
  job: string
  street: string
  value: number
  ago: number
  extra?: string
  phoneOnly?: true
  says?: Answer[]
  owner?: Owner
}

export const PEOPLE: Person[] = [
  {
    name: 'Irina Petrov',
    job: 'New roof',
    street: '9 Quarry Road',
    value: 16800,
    ago: 1,
    extra: 'an ice barrier at the eaves',
    says: [[1, 1, 'Thank you Dale, got it.']],
  },
  { name: 'Kevin Tran', job: 'Roof over the garage', street: '77 Linden Court', value: 5900, ago: 2 },
  { name: 'Omar Yusuf', job: 'Skylight replacement', street: '31 Mill Street', value: 3400, ago: 3 },
  {
    name: 'Anna Kowalski',
    job: 'Flat roof over the kitchen',
    street: '204 Sparrow Lane',
    value: 7700,
    ago: 4,
    says: [[1, 2, 'What kind of membrane is it, EPDM or TPO?']],
    owner: [2, 'resume'],
  },
  {
    name: 'Tom Kessler',
    job: 'Hail repair',
    street: '1160 Prospect Avenue',
    value: 8900,
    ago: 5,
    says: [
      [1, 1, 'Got it, thanks'],
      [2, 2, 'Insurance approved it this morning. Go ahead and schedule us.'],
    ],
    owner: [3, 'win'],
  },
  {
    name: 'Nadia Haddad',
    job: 'New roof',
    street: '58 Orchard Way',
    value: 17900,
    ago: 6,
    extra: 'new pipe boots',
    says: [[3, 2, 'Is there anything you can do on the price? The other bid is $2,000 less.']],
  },
  {
    name: 'Shauna McBride',
    job: 'New roof',
    street: '12 Fairview Drive',
    value: 15200,
    ago: 7,
    says: [[1, 1, 'Yes it came through. We are comparing three quotes and should know more next week.']],
  },
  {
    name: 'Priya Raman',
    job: 'New roof',
    street: '640 Hawthorne Street',
    value: 15750,
    ago: 8,
    extra: 'ridge vent along the full length',
  },
  {
    name: 'Luis Ortega',
    job: 'Metal roof',
    street: '22 Birch Lane',
    value: 26300,
    ago: 9,
    extra: 'snow guards over both doors',
    says: [[4, 1, "Please don't close it! We want to go ahead, I was waiting on my bonus. What do you need from us?"]],
  },
  {
    name: 'Janelle Pruitt',
    job: 'Chimney flashing repair',
    street: '415 Water Street',
    value: 1950,
    ago: 10,
    says: [[1, 0, 'Automatic reply: I am out of the office this week and will reply when I am back.']],
  },
  { name: 'Hattie Osgood', job: 'Slate repair', street: '3 Church Hill', value: 6600, ago: 11 },
  {
    name: 'Minh Nguyen',
    job: 'New roof',
    street: '88 Garfield Avenue',
    value: 16300,
    ago: 12,
    says: [[1, 2, 'Does the price include the two skylights or are those separate?']],
    owner: [1, 'resume'],
  },
  { name: 'Curtis Vance', job: 'Gutters', street: '19 Dogwood Circle', value: 2900, ago: 13 },
  { name: 'Paul Haas', job: 'Gutters', street: '702 Second Street', value: 3200, ago: 14 },
  {
    name: 'Desmond Jacobs',
    job: 'New roof',
    street: '27 Maple Terrace',
    value: 12600,
    ago: 15,
    says: [[3, 1, "It slid, sorry. We're thinking after tax season."]],
  },
  { name: 'Ellen Frye', job: 'New roof', street: '310 Ridge Road', value: 10900, ago: 16 },
  {
    name: 'Chidi Okafor',
    job: 'New roof',
    street: '1501 Franklin Street',
    value: 17100,
    ago: 17,
    extra: 'new decking where it is soft',
    says: [[2, 1, 'We got a quote for $14,900. Can you get closer to that?']],
    owner: [4, 'lose', 'Price'],
  },
  {
    name: 'Colleen Fenn',
    job: 'Gutters',
    street: '64 Ash Street',
    value: 3850,
    ago: 19,
    says: [[2, 1, "Good tip about the hangers! We went with my neighbor's guy though."]],
  },
  { name: 'Fred Bishop', job: 'Leak repair', street: '5 Cooper Lane', value: 2250, ago: 20 },
  {
    name: 'Gina Castellano',
    job: 'New roof',
    street: '233 Highland Avenue',
    value: 19700,
    ago: 21,
    says: [[1, 2, 'We decided to sell the house as it is. Thanks anyway.']],
  },
  {
    name: 'Erik Sorensen',
    job: 'Skylight leak repair',
    street: '41 Harbor Street',
    value: 2650,
    ago: 23,
    says: [[1, 1, 'No, still dripping in the hallway. Are you free this week?']],
    owner: [2, 'win'],
  },
  {
    name: 'Calvin Quinn',
    job: 'Metal roof',
    street: '900 Old Mill Road',
    value: 24500,
    ago: 24,
    says: [[2, 1, "Honestly it's over our budget."]],
    owner: [5, 'lose', 'Price'],
  },
  {
    name: 'Dana Whitlock',
    job: 'New roof',
    street: '418 Alder Street',
    value: 18400,
    ago: 26,
    extra: 'haul-away and new pipe boots',
    says: [[1, 1, 'No, still on the list! We had a baby. Can you still do it before spring?']],
    owner: [3, 'win'],
  },
  { name: 'Wes Larkin', job: 'New roof', street: '76 County Road 9', value: 11400, ago: 27 },
  { name: 'Stan Dudek', job: 'Flat roof over the shop', street: '18 Foundry Street', value: 9800, ago: 28 },
  {
    name: 'Maureen Rourke',
    job: 'Metal roof',
    street: '520 Lakeview Drive',
    value: 28900,
    ago: 29,
    says: [[3, 2, "I'm glad you wrote. Can you call me Thursday?"]],
  },
  { name: 'Marisol Reyes', job: 'New roof', street: '14 Poplar Street', value: 9300, ago: 30 },
  {
    name: 'Marco Delgado',
    job: 'New roof',
    street: '365 Union Street',
    value: 14600,
    ago: 31,
    says: [[1, 2, 'Sorry, life got in the way. Still need it. When can you start?']],
    owner: [6, 'win'],
  },
  {
    name: 'Karen Brandt',
    job: 'New roof and gutters',
    street: '71 Sycamore Avenue',
    value: 21750,
    ago: 33,
    says: [[1, 1, 'We went with another company in the end, sorry!']],
  },
  {
    name: 'Sofia Mendes',
    job: 'Hail repair',
    street: '129 Chestnut Street',
    value: 7800,
    ago: 34,
    says: [[2, 2, 'Still waiting on the adjuster. Give it a couple of weeks.']],
  },
  {
    name: 'Lorraine Webb',
    job: 'New roof',
    street: '8 Meadow Lane',
    value: 13400,
    ago: 36,
    says: [[3, 1, 'Not interested anymore, thank you.']],
  },
  {
    name: 'Walt Keim',
    job: 'Metal roof on the barn',
    street: '4410 Township Road',
    value: 23100,
    ago: 37,
    phoneOnly: true,
    says: [[1, 0, 'Try me again in the spring.']],
  },
  { name: 'Hank Albrecht', job: 'Metal roof', street: '1203 Stone Bridge Road', value: 22300, ago: 39 },
  {
    name: 'Elise Paquette',
    job: 'Slate repair',
    street: '36 Abbey Street',
    value: 4150,
    ago: 40,
    says: [[1, 1, 'Yes, all done. Thanks for checking.']],
  },
  {
    name: 'Peter Novak',
    job: 'New roof',
    street: '250 Grant Street',
    value: 13900,
    ago: 42,
    says: [[1, 1, 'We did, thanks']],
  },
  {
    name: 'Bev Abbott',
    job: 'New roof',
    street: '17 Willow Court',
    value: 12300,
    ago: 44,
    says: [[2, 1, 'Yes please, and could you stop by again? The back corner got worse.']],
    owner: [9, 'resume'],
  },
  { name: 'Monique Carver', job: 'New roof', street: '830 Lincoln Avenue', value: 18950, ago: 47 },
  {
    name: 'Ingrid Lindqvist',
    job: 'Cedar roof',
    street: '2 Hillcrest Road',
    value: 27400,
    ago: 48,
    says: [[1, 3, 'Not yet. The kitchen comes first. Maybe in the spring.']],
  },
  { name: 'Pat Gallagher', job: 'New roof and gutters', street: '96 Elm Street', value: 23200, ago: 52 },
  { name: 'June Tillman', job: 'New roof', street: '55 Valley View', value: 16500, ago: 56 },
  {
    name: 'Bill Stroud',
    job: 'Roof over the garage',
    street: '612 Pine Street',
    value: 4700,
    ago: 58,
    says: [[1, 4, 'Did it myself with my son. Came out all right.']],
  },
  { name: 'Victor Salas', job: 'New roof', street: '1330 Broadway', value: 14100, ago: 60 },
  {
    name: 'Rosalind Iverson',
    job: 'Leak repair',
    street: '48 Canal Street',
    value: 4500,
    ago: 63,
    says: [[1, 1, 'Please take me off your list.']],
  },
  {
    name: 'Trish Zeller',
    job: 'New roof and gutters',
    street: '207 Beech Street',
    value: 20400,
    ago: 66,
    says: [[2, 1, 'The claim finally paid out. Please come out and take another look.']],
  },
  { name: 'Greg Underhill', job: 'Cedar roof', street: '1 Overlook Lane', value: 25400, ago: 71 },
  { name: 'Joan Meeker', job: 'New roof', street: '381 Depot Street', value: 12900, ago: 78 },
]

const slug = (n: string) => n.toLowerCase().replace(/[^a-z]+/g, '.')
export const sampleQuotes = (today: Day): Draft[] =>
  PEOPLE.map((p, i) => ({
    name: p.name,
    job: p.job,
    street: p.street,
    value: p.value,
    sentOn: addDays(today, -p.ago),
    extra: p.extra || '',
    email: p.phoneOnly ? '' : `${slug(p.name)}@example.com`,
    phone: `(614) 555-01${String(43 + i).padStart(2, '0')}`,
  }))
export const personOf = (name: string) => PEOPLE.find((p) => p.name === name)
