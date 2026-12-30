// Diagrams that a class writes. Each is a real one: from a course on systems, databases, software or biology, or what a model writes
// when a person asks it for a diagram. `diagram.spec.ts` draws them all, in Node and in the browsers.

export type Source = {
  type: 'flowchart' | 'sequence' | 'state' | 'class' | 'er'
  source: string /** What the developer gets as warnings, as words in them. */
  warns?: RegExp[]
}

export const sources: Record<string, Source> = {
  // ---- Flowcharts
  request: {
    type: 'flowchart',
    source: `flowchart TD
  A([Request arrives]) --> B{Token valid?}
  B -->|yes| C[Read the class list]
  B -->|no| D[Send 401]
  C --> E[(Database)]
  E --> F[Send the page]`,
  },
  marks: {
    type: 'flowchart',
    source: `flowchart TD
  A([Request arrives]):::quiet --> B{Token valid?}
  B -->|yes| C[Read the class list]
  B -->|no| D[Send 401]:::warning
  C --> E[(Database)]:::important
  E --> F[Send the page]`,
  },
  groups: {
    type: 'flowchart',
    source: `flowchart LR
  subgraph client [Browser]
    a1[Student writes an answer] --> a2{Is it empty?}
    a2 -->|yes| a3[Show a message]
    a3 --> a1
    a2 -->|no| a4[Post the form]
  end
  subgraph server [Server]
    b1[Read the session] --> b2{Signed in?}
    b2 -->|no| b3[Go to sign-in]
    b2 -->|yes| b4{Before the deadline?}
    b4 -->|no| b5[Mark as late]
    b4 -->|yes| b6[Mark as on time]
    b5 --> b7[Check the length]
    b6 --> b7
    b7 --> b8{Too long?}
    b8 -->|yes| b9[Refuse with a reason]
    b8 -->|no| b10[Save the answer]
  end
  subgraph store [Storage]
    c1[(Answers)] --> c2[Copy to the backup]
    c2 --> c3[(Backup)]
  end
  a4 --> b1
  b10 --> c1
  b9 -.-> a3
  c1 ==> d1[Show Saved]
  d1 --> d2([Done])`,
  },
  'old shapes': {
    type: 'flowchart',
    source: `graph TB
  a[Rectangle] --- b(Rounded)
  b --> c([Stadium])
  c --> d[[Subroutine]]
  d --> e[(Cylinder)]
  e --> f((Circle))
  f --> g>Flag]
  g --> h{Diamond}
  h --> i{{Hexagon}}
  i --> j[/Lean right/]
  j --> k[\\Lean left\\]
  k --> l[/Trapezoid\\]
  l --> m[\\Upside down/]
  m --> n(((Double circle)))`,
  },
  'new shapes one': {
    type: 'flowchart',
    source: `flowchart LR
  a@{ shape: rect, label: "Process" } --> b@{ shape: rounded, label: "Event" }
  b --> c@{ shape: stadium, label: "Terminal" } --> d@{ shape: subproc, label: "Subprocess" }
  d --> e@{ shape: cyl, label: "Data store" } --> f@{ shape: circle, label: "Start here" }
  f --> g@{ shape: odd, label: "Odd one" } --> h@{ shape: diam, label: "Decision" }
  h --> i@{ shape: hex, label: "Prepare" } --> j@{ shape: lean-r, label: "Input" }
  j --> k@{ shape: lean-l, label: "Output" } --> l@{ shape: trap-b, label: "Priority" }
  l --> m@{ shape: trap-t, label: "Manual" } --> n@{ shape: dbl-circ, label: "Stop" }`,
  },
  'new shapes two': {
    type: 'flowchart',
    source: `flowchart TD
  a@{ shape: notch-rect, label: "Card" } --> b@{ shape: lin-rect, label: "Lined" }
  b --> c@{ shape: sm-circ, label: "x" } --> d@{ shape: fr-circ, label: "y" }
  d --> e@{ shape: fork, label: "z" } --> f@{ shape: hourglass, label: "Collate" }
  f --> g@{ shape: brace, label: "Comment" } --> h@{ shape: brace-r, label: "On the right" }
  h --> i@{ shape: braces, label: "Both sides" } --> j@{ shape: bolt, label: "Link" }
  j --> k@{ shape: doc, label: "Document" } --> l@{ shape: delay, label: "Delay" }
  l --> m@{ shape: das, label: "Direct access" } --> n@{ shape: lin-cyl, label: "Disk" }`,
    warns: [/shows no words/],
  },
  'new shapes three': {
    type: 'flowchart',
    source: `flowchart TD
  a@{ shape: curv-trap, label: "Display" } --> b@{ shape: div-rect, label: "Divided" }
  b --> c@{ shape: tri, label: "Extract" } --> d@{ shape: win-pane, label: "Internal" }
  d --> e@{ shape: f-circ, label: "q" } --> f@{ shape: lin-doc, label: "Lined document" }
  f --> g@{ shape: notch-pent, label: "Loop limit" } --> h@{ shape: flip-tri, label: "Manual file" }
  h --> i@{ shape: sl-rect, label: "Manual input" } --> j@{ shape: docs, label: "Documents" }
  j --> k@{ shape: st-rect, label: "Processes" } --> l@{ shape: flag, label: "Paper tape" }
  l --> m@{ shape: bow-rect, label: "Stored" } --> n@{ shape: cross-circ, label: "s" }
  n --> o@{ shape: tag-doc, label: "Tagged document" } --> p@{ shape: tag-rect, label: "Tagged" }
  p --> q@{ shape: text, label: "Only words" }`,
    warns: [/shows no words/],
  },
  'every arrow': {
    type: 'flowchart',
    source: `flowchart LR
  A --> B
  A --- C
  A -.-> D
  A -.- E
  A ==> F
  A === G
  A --o H
  A --x I
  B <--> C
  D o--o E
  F x--x G
  H ~~~ I
  A ----> J
  B -- a text --> K
  C == thick words ==> K
  D -. dotted words .-> K
  E -->|between bars| K`,
  },
  'many at once': {
    type: 'flowchart',
    source: `flowchart TB
  a & b & c --> d & e
  d --> f
  e --> f; f --> a`,
  },
  'groups in groups': {
    type: 'flowchart',
    source: `flowchart TB
  subgraph uni[University]
    direction LR
    subgraph arts[Faculty of Arts]
      psy[Psychology] --> ling[Linguistics]
    end
    subgraph sci[Faculty of Science]
      subgraph life[Life sciences]
        bio[Biology] --> zoo[Zoology]
      end
      cs[Computer Science]
    end
    arts --> sci
  end
  uni --> gov[Government]`,
  },
  'to itself': {
    type: 'flowchart',
    source: `flowchart TD
  A[Wait for a key] --> A
  A -->|Escape| B[Close]
  B -->|open again| A`,
  },
  'lines in a label': {
    type: 'flowchart',
    source: `flowchart LR
  A["First line<br>second line<br/>third line"] --> B["A long sentence that goes over more than one line because nobody put a break in it"]
  B --> C["Quotes #quot;here#quot; and a hash #35;1"]`,
  },
  markdown: {
    type: 'flowchart',
    source: 'flowchart LR\n  A["`**Bold** and *slanted* words`"] --> B["`Two\n  lines`"]',
  },
  french: {
    type: 'flowchart',
    source: `flowchart TD
  A[L'étudiant écrit sa réponse] --> B{Déjà notée ?}
  B -->|oui| C[« Merci »]
  B -->|non| D[Où est le problème ?]
  D --> E[Réessayer à midi, œuvre complète]`,
  },
  chinese: {
    type: 'flowchart',
    source: `flowchart TD
  开始[开始上课] --> 判断{学生到齐了吗？}
  判断 -->|是| 讲课[开始讲课]
  判断 -->|否| 等待[再等五分钟]
  等待 --> 判断`,
  },
  arabic: {
    type: 'flowchart',
    source: `flowchart RL
  A[يكتب الطالب الجواب] --> B{هل الجواب صحيح؟}
  B -->|نعم| C[أحسنت]
  B -->|لا| D[حاول مرة أخرى]`,
  },
  hindi: {
    type: 'flowchart',
    source: `flowchart TD
  A[विद्यार्थी उत्तर लिखता है] --> B[शिक्षक पढ़ता है]
  B --> C[ภาษาไทย] --> D[日本語のテキスト] --> E[한국어 텍스트]`,
  },
  'a long word': {
    type: 'flowchart',
    source: `flowchart TD
  A[Donaudampfschifffahrtselektrizitätenhauptbetriebswerkbauunterbeamtengesellschaft] --> B[https://example.org/a/very/long/address/that/has/no/space/in/it?with=a&query=too]
  B --> C[WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW]`,
  },
  emoji: {
    type: 'flowchart',
    source: `flowchart LR
  A[Ready 🚀] --> B[👩‍🔬 Works in the lab]
  B --> C[Done ✅]`,
  },
  'html in a label': {
    type: 'flowchart',
    source: `flowchart LR
  A["<img src=x onerror=alert(1)>"] --> B["<b>bold</b> & <script>x</script>"]
  B --> C["1 < 2 and 3 > 2"]`,
    warns: [/HTML/],
  },
  'names from the author': {
    type: 'flowchart',
    source: `flowchart LR
  accTitle: How a kettle works
  accDescr: The switch heats the water, and steam turns the switch off.
  S[Switch] --> H[Heater] --> W[Water]
  W -->|steam| S`,
  },
  comments: {
    type: 'flowchart',
    source: `%% The first line can be a comment
flowchart LR
  %% so can this one
  A --> B`,
  },
  'one box': { type: 'flowchart', source: 'flowchart TD\n  A[Only this]' },
  bottom: {
    type: 'flowchart',
    source: 'flowchart BT\n  leaf1 --> branch1 --> trunk\n  leaf2 --> branch1\n  leaf3 --> branch2 --> trunk',
  },
  'as a model writes it': {
    type: 'flowchart',
    source: `graph LR;
    A[Glucose] -->|Glycolysis| B[Pyruvate];
    B -->|"Oxygen (O2)"| C[Acetyl-CoA];
    C --> D((Krebs cycle));
    D --> E[Electron transport];
    B -->|No oxygen| F[Lactate];`,
  },

  // ---- Sequences
  feedback: {
    type: 'sequence',
    source: `sequenceDiagram
  participant S as Student
  participant P as Server
  participant D as Database
  S->>P: Send answer
  P->>D: Save it
  D-->>P: Saved
  loop Every minute
    S->>P: Any feedback?
    alt Feedback is ready
      P-->>S: Here it is
    else Not yet
      P-->>S: Try again later
    end
  end
  Note over S,P: The page stays open`,
  },
  fragments: {
    type: 'sequence',
    source: `sequenceDiagram
  Alice->>Bob: Hello
  opt Only on Monday
    Bob->>Alice: How was the weekend?
  end
  par To the lab
    Alice->>Carol: Bring the samples
  and To the office
    Alice->>Dan: Bring the forms
  end
  critical The door must open
    Bob->>Door: Knock
  option Nobody is there
    Bob->>Bob: Wait
  end
  break The bell rings
    Alice->>Bob: We must stop
  end`,
  },
  activations: {
    type: 'sequence',
    source: `sequenceDiagram
  actor U as User
  U->>+Web: Open the page
  Web->>+Api: Get the grades
  Api-->>-Web: The grades
  activate Cache
  Web->>Cache: Keep them
  deactivate Cache
  Web-->>-U: Show them`,
  },
  'every message': {
    type: 'sequence',
    source: `sequenceDiagram
  A->B: solid line
  A-->B: dotted line
  A->>B: solid arrow
  A-->>B: dotted arrow
  A<<->>B: both ways
  A<<-->>B: both ways, dotted
  A-xB: a cross
  A--xB: a cross, dotted
  A-)B: does not wait
  A--)B: does not wait, dotted
  A->>A: to itself`,
  },
  notes: {
    type: 'sequence',
    source: `sequenceDiagram
  participant John
  Note right of John: Thinks for<br/>a long time
  Note left of John: Sits
  John->>Mary: Ready
  Note over John,Mary: Both are ready now`,
  },
  'boxes of people': {
    type: 'sequence',
    source: `sequenceDiagram
  box Browser
    participant Page
    participant Worker
  end
  box The cloud
    participant Api
  end
  Page->>Worker: Count
  Worker->>Api: Store
  Api-->>Page: Stored`,
  },
  'comes and goes': {
    type: 'sequence',
    source: `sequenceDiagram
  Teacher->>Student: Start
  create participant Helper
  Student->>Helper: Come here
  destroy Helper
  Helper-->>Student: Finished
  Student->>Teacher: Finished too`,
  },
  'kinds of people': {
    type: 'sequence',
    source: `sequenceDiagram
  participant a@{ "type": "boundary" }
  participant b@{ "type": "control" }
  participant c@{ "type": "entity" }
  participant d@{ "type": "database" }
  participant e@{ "type": "collections" }
  participant f@{ "type": "queue" }
  a->>b: one
  b->>c: two
  c->>d: three
  d->>e: four
  e->>f: five`,
  },
  poignée: {
    type: 'sequence',
    source: `sequenceDiagram
  participant C as Élève
  participant S as Serveur
  C->>S: SYN, prêt à écouter
  S-->>C: SYN-ACK, d'accord
  C->>S: ACK, c'est réglé`,
  },

  // ---- States
  process: {
    type: 'state',
    source: `stateDiagram-v2
  [*] --> Ready
  Ready --> Running: start
  Running --> Blocked: wait for disk
  Blocked --> Ready: disk is done
  Running --> Ready: timeout
  Running --> [*]: exit`,
  },
  nested: {
    type: 'state',
    source: `stateDiagram-v2
  [*] --> Open
  state Open {
    [*] --> Draft
    Draft --> Review: hand in
    state Review {
      [*] --> First
      First --> Second
    }
  }
  Open --> Closed: deadline
  Closed --> [*]`,
  },
  'at the same time': {
    type: 'state',
    source: `stateDiagram-v2
  [*] --> Active
  state Active {
    [*] --> LightOff
    LightOff --> LightOn: switch
    LightOn --> LightOff: switch
    --
    [*] --> Quiet
    Quiet --> Loud: turn
  }`,
  },
  'choice and fork': {
    type: 'state',
    source: `stateDiagram-v2
  state check <<choice>>
  state split <<fork>>
  state meet <<join>>
  [*] --> check
  check --> split: grade over 50
  check --> Again: grade under 50
  split --> Letter
  split --> Record
  Letter --> meet
  Record --> meet
  meet --> [*]`,
  },
  'state notes': {
    type: 'state',
    source: `stateDiagram-v2
  direction LR
  s1: The first state
  state "A state with a long description" as s2
  s1 --> s2
  note right of s1
    This note has
    two lines
  end note
  note left of s2 : A short one`,
  },
  état: {
    type: 'state',
    source: `stateDiagram-v2
  [*] --> Prêt
  Prêt --> Occupé: démarrer
  Occupé --> Prêt: fini`,
  },
  'state marks': {
    type: 'state',
    source: 'stateDiagram-v2\n  [*] --> Safe\n  Safe --> Broken:::warning\n  Broken --> [*]',
  },

  // ---- Classes
  animals: {
    type: 'class',
    source: `classDiagram
  class Animal {
    +int age
    -String name
    +move(distance) bool
  }
  class Dog {
    +bark()
  }
  Animal <|-- Dog
  Dog "1" --> "0..*" Toy : owns`,
  },
  relations: {
    type: 'class',
    source: `classDiagram
  A <|-- B : is a
  C *-- D : has parts
  E o-- F : collects
  G --> H : knows
  I -- J : is next to
  K ..> L : needs
  M ..|> N : does what it says
  O .. P : near
  Q <|--|> R : both
  S ()-- T`,
  },
  members: {
    type: 'class',
    source: `classDiagram
  class List~T~ {
    <<interface>>
    #T[] items
    ~int size
    +add(T item)$ void
    +sort()* List~T~
    +int max$
  }
  class Colour {
    <<enumeration>>
    RED
    GREEN
  }
  List~T~ --> Colour`,
  },
  namespaces: {
    type: 'class',
    source: `classDiagram
  namespace Shapes {
    class Circle {
      +double radius
    }
    class Square
  }
  namespace Paint {
    class Brush
  }
  Brush --> Circle
  note "All sizes are in metres"
  note for Square "Four equal sides"`,
  },
  'class direction': {
    type: 'class',
    source:
      'classDiagram\n  direction LR\n  class Client["The client"]\n  Client --> Server : asks\n  Server --> Store : writes\n  Store --> Disk : keeps',
  },
  étudiant: {
    type: 'class',
    source:
      'classDiagram\n  class Étudiant {\n    +String prénom\n    +étudier(durée) bool\n  }\n  Personne <|-- Étudiant',
  },
  'class marks': {
    type: 'class',
    source: 'classDiagram\n  class Base:::important\n  class Old:::quiet\n  Base <|-- Old',
  },

  // ---- Entities
  orders: {
    type: 'er',
    source: `erDiagram
  CUSTOMER ||--o{ ORDER : places
  ORDER ||--|{ LINE : contains
  CUSTOMER {
    int id PK
    string email UK "work address"
  }
  ORDER {
    int id PK
    int customer_id FK
  }`,
  },
  'every number': {
    type: 'er',
    source: `erDiagram
  A ||--|| B : "one for one"
  C |o--o| D : maybe
  E }o--o{ F : "many to many"
  G }|--|{ H : some
  I ||..o{ J : "does not need"
  K one to many L : words`,
  },
  'er names': {
    type: 'er',
    source: `erDiagram
  direction LR
  p[Person] {
    string first_name
    string last_name
  }
  a["Customer account"] {
    string email PK, FK
  }
  p ||--o| a : has`,
  },
  学校: { type: 'er', source: 'erDiagram\n  "学生" ||--o{ "成绩" : "有"\n  "学生" {\n    string 姓名\n  }' },
  'er marks': {
    type: 'er',
    source: 'erDiagram\n  COURSE:::important ||--o{ SECTION : has\n  SECTION }o--|| ROOM:::quiet : "is in"',
  },
}
