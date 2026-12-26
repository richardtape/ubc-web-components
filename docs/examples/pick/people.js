// 2,000 made-up people. A rule makes them from lists of names. In your app, they are in a database, and it does the search.
const first = `Aisha Alejandro Amara Anna Arjun Beatriz Chen Chloé Daniel Diego Elif Emma Fatima Finn Grace Hana Hiro Ibrahim Ines Isaac
  Jasper Jin Kai Kateryna Kwame Lars Leila Lucas Maya Mei Mohammed Nadia Ngozi Noah Olivia Omar Priya Quinn Rosa Ruth Sam Sofía Tariq
  Thandi Uma Viktor Wei Yara Yusuf Zoë`.split(/\s+/)
const last = `Ahmed Baker Bergström Campbell Chan Charlie Cohen Das Dubois Evans Fraser García Haddad Ito Joseph Kaur Kim Kowalski
  Lee Li MacDonald Mensah Nguyen Núñez Okafor Park Patel Raman Rossi Sato Schmidt Singh Tanaka Tremblay Wong Yilmaz`.split(/\s+/)
const programs = ['Anthropology', 'Biology', 'Chemistry', 'Computer science', 'Economics', 'Forestry', 'Geography', 'History', 'Mathematics', 'Physics', 'Statistics']

// After 1,800 people the names come again, with another program. So `note` tells two people with one name apart.
export const people = Array.from({ length: 2000 }, (_, i) => ({
  value: `p${1001 + i}`,
  label: `${first[i % first.length]} ${last[Math.floor(i / first.length) % last.length]}`,
  note: `${programs[(i * 7) % programs.length]}, year ${1 + (i % 4)}`,
  isPrivate: i % 23 === 7, // this person asked that nobody finds them
}))

/** Capitals and accents do not matter, as in the search of the element. */
const fold = (text) => text.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')

/** The people who have all of the words in their name or their note, in any order. With no words, nobody. */
export function search(words) {
  const all = fold(words).split(/\s+/).filter(Boolean)
  return all.length ? people.filter(({ label, note }) => all.every((word) => fold(`${label} ${note}`).includes(word))) : []
}
