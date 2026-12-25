export const sources = {
flowSmall: `flowchart TD
  A([Request arrives]) --> B{Token valid?}
  B -->|yes| C[Read the class list]
  B -->|no| D[Send 401]
  C --> E[(Database)]
  E --> F[Send the page]`,
flowLarge: `flowchart LR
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
sequence: `sequenceDiagram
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
state: `stateDiagram-v2
  [*] --> Ready
  Ready --> Running: start
  Running --> Blocked: wait for disk
  Blocked --> Ready: disk is done
  Running --> Ready: timeout
  Running --> [*]: exit`,
klass: `classDiagram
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
er: `erDiagram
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
mistake: `flowchart TD
  A[Start --> B[End]`,
gantt: `gantt
  title Plan
  section One
  Read :a1, 2026-01-01, 3d`,
styled: `flowchart TD
  A[Start]:::hot --> B[End]
  classDef hot fill:#f00,color:#fff
  style B fill:#ff0
  linkStyle 0 stroke:#0f0
  click A "https://example.com"`,
}
