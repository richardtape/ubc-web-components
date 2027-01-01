// Equations that a class writes, and drawings that our two other libraries could write. A reviewer wrote them. `notAllowed` must accept
// each, or a reader sees "It has a mistake" for a good equation. The ones that src/content/formula.ts must first change are in `changed`.
const R = String.raw
export const equations: string[] = R`x^2+y^2=r^2
x=\frac{-b\pm\sqrt{b^2-4ac}}{2a}
e^{i\pi}+1=0
\sum_{i=1}^{n}i=\frac{n(n+1)}{2}
\int_0^\infty e^{-x^2}\,dx=\frac{\sqrt\pi}{2}
\lim_{x\to0}\frac{\sin x}{x}=1
f'(x)=\lim_{h\to0}\frac{f(x+h)-f(x)}{h}
f''(x)+3f'(x)-4f(x)=0
y'''-y=0
\frac{d}{dx}\left(x^n\right)=nx^{n-1}
\frac{\partial^2u}{\partial t^2}=c^2\nabla^2u
\int\frac{1}{1+x^2}\,dx=\arctan x+C
\left.\frac{x^3}{3}\right|_0^1=\frac13
\int_a^b f(x)\,dx=F(b)-F(a)
\iint_D f(x,y)\,dA
\iiint_V\rho\,dV
\oint_C\vec F\cdot d\vec r
\oiint_S\vec E\cdot d\vec A=\frac{Q}{\varepsilon_0}
\int\!\!\!\int_D f\,dx\,dy
\int\!\!\!\int\!\!\!\int_V\!\!f\,dV
f\!\left(\frac{x}{2}\right)
\Gamma\!\left(\tfrac12\right)=\sqrt\pi
P\!\left(A\mid B\right)=\frac{P\!\left(B\mid A\right)P\!\left(A\right)}{P\!\left(B\right)}
\begin{aligned}f\!\left(x\right)&=g\!\left(x\right)+h\!\left(x\right)\\f\!\left(y\right)&=g\!\left(y\right)+h\!\left(y\right)\\f\!\left(z\right)&=g\!\left(z\right)+h\!\left(z\right)\\f\!\left(0\right)&=g\!\left(0\right)+h\!\left(0\right)\\f\!\left(1\right)&=1\end{aligned}
\begin{pmatrix}a&b\\c&d\end{pmatrix}
\begin{bmatrix}1&0&0\\0&1&0\\0&0&1\end{bmatrix}
\begin{vmatrix}a&b\\c&d\end{vmatrix}=ad-bc
\begin{Vmatrix}a\\b\end{Vmatrix}
\begin{Bmatrix}a\\b\end{Bmatrix}
\begin{matrix}1&2\\3&4\end{matrix}
\left(\begin{array}{cc|c}1&2&3\\4&5&6\end{array}\right)
\begin{array}{|c|c|}\hline p&q\\\hline T&F\\\hline\end{array}
\begin{array}{ccc|c}p&q&r&p\land q\\\hline T&T&F&T\\T&F&T&F\end{array}
A=\begin{bmatrix}a_{11}&\cdots&a_{1n}\\\vdots&\ddots&\vdots\\a_{m1}&\cdots&a_{mn}\end{bmatrix}
\begin{smallmatrix}a&b\\c&d\end{smallmatrix}
|x|=\begin{cases}x&x\ge0\\-x&x<0\end{cases}
f(x)=\begin{cases}x^2&\text{if }x<1\\2-x&\text{otherwise}\end{cases}
\begin{rcases}a\\b\end{rcases}\Rightarrow c
\begin{aligned}a&=b+c\\&=d\end{aligned}
\begin{align}a&=b\\c&=d\end{align}
\begin{align*}a&=b\\c&=d\end{align*}
\begin{equation}E=mc^2\end{equation}
\begin{equation*}E=mc^2\end{equation*}
\begin{gather}a=b\\c=d\end{gather}
\begin{gathered}a=b\\c=d\end{gathered}
\begin{split}a&=b\\&=c\end{split}
\begin{alignat}{2}a&=b&c&=d\\e&=f&g&=h\end{alignat}
E=mc^2\tag{1}
E=mc^2\tag*{A}
\begin{align}a&=b\tag{2}\\c&=d\end{align}
F=ma
F=G\frac{m_1m_2}{r^2}
v=v_0+at
x=x_0+v_0t+\tfrac12at^2
\vec F=m\vec a
\overrightarrow{AB}+\overrightarrow{BC}=\overrightarrow{AC}
\overline{AB}\parallel\overline{CD}
\angle ABC=90^\circ
\triangle ABC\cong\triangle DEF
\triangle ABC\sim\triangle DEF
\hat\imath+\hat\jmath+\hat k
\hat{x}\bar{x}\tilde{x}\dot{x}\ddot{x}\vec{x}\check{x}\breve{x}\acute{x}\grave{x}\mathring{x}
\widehat{ABC}\quad\widetilde{xyz}
\underline{x+y}
\overbrace{a+b+c}^{3}
\underbrace{x+x+\cdots+x}_{n\text{ times}}
\overset{?}{=}
\underset{x\to0}{\lim}
\stackrel{\text{def}}{=}
a\equiv b\pmod n
a\bmod n
\gcd(a,b)=1
\binom nk=\frac{n!}{k!(n-k)!}
\dbinom nk\tbinom nk
(a+b)^n=\sum_{k=0}^n\binom nk a^{n-k}b^k
\prod_{i=1}^n x_i
\sum_{\substack{1\le i\le n\\i\ne j}}a_i
\sum_{\mathclap{1\le i<j\le n}}x_{ij}
\sum_{\mathclap{1\le i<j\le n}}x_{ij}+\sum_{\mathclap{1\le i<j\le n}}y_{ij}+\sum_{\mathclap{1\le i<j\le n}}z_{ij}+\sum_{\mathclap{1\le i<j\le n}}w_{ij}+\sum_{\mathclap{1\le i<j\le n}}u_{ij}+\sum_{\mathclap{1\le i<j\le n}}v_{ij}
\coprod\bigcup_{i}A_i\cap\bigcap_iB_i
\bigoplus_i V_i\otimes\bigotimes_j W_j
A\cup B\cap C\setminus D
x\in\mathbb R,\;y\notin\mathbb Q
\emptyset\subset A\subseteq B\subsetneq C
\{x\in\mathbb Z\mid x>0\}
\left\{x\,\middle|\,x>0\right\}
\forall\varepsilon>0\;\exists\delta>0:|x-a|<\delta\implies|f(x)-L|<\varepsilon
p\land q\lor\lnot r
p\rightarrow q\equiv\lnot p\lor q
p\iff q
\therefore x=2\quad\because y=1
a\ne b,\ a\not=b,\ a\not\in B
a\le b\ge c\ll d\gg e
a\approx b\sim c\simeq d\cong e\propto f
\alpha\beta\gamma\delta\epsilon\varepsilon\zeta\eta\theta\vartheta
\iota\kappa\lambda\mu\nu\xi\pi\rho\sigma\tau\upsilon\phi\varphi\chi\psi\omega
\Gamma\Delta\Theta\Lambda\Xi\Pi\Sigma\Upsilon\Phi\Psi\Omega
\mathcal L\mathscr F\mathfrak g\mathbb N\mathbf v\mathsf A\mathtt x\mathrm d\mathit{abc}
\boldsymbol{\alpha}\bm{x}
\text{speed}=\frac{\text{distance}}{\text{time}}
\text{It's }x\text{ and }y
\text{if $x>0$ then $y$}
\text{caf\'e na\"ive}
\text{a \textbf{bold} and \textit{italic} word}
\textcolor{red}{x}+\color{blue}y
\colorbox{yellow}{$x=1$}
\fcolorbox{red}{white}{$x$}
\boxed{x=3}
\boxed{\begin{aligned}a&=b\\c&=d\end{aligned}}
\cancel{x}+\bcancel{y}+\xcancel{z}+\sout{w}
\frac{\cancel{(x-1)}(x+2)}{\cancel{(x-1)}}
\cancelto{0}{x}
\frac{5\,\cancel{\text{km}}}{1}\times\frac{1000\,\text{m}}{1\,\cancel{\text{km}}}
9.8\,\mathrm{m/s^2}
6.022\times10^{23}\,\mathrm{mol^{-1}}
25^\circ\mathrm C
25\,\degree
\ce{H2O}
\ce{2H2 + O2 -> 2H2O}
\ce{CO2 + C <=> 2CO}
\ce{SO4^2-}
\ce{^{227}_{90}Th+}
\ce{A ->[H2O] B}
\ce{A ->[\text{heat}][\text{cat.}] B}
\ce{CH3-CH2-OH}
\ce{CH2=CH2}
\ce{HC#CH}
\ce{CuSO4*5H2O}
\ce{Zn^2+ <=>[+ 2OH-][+ 2H+] Zn(OH)2 v}
\ce{AgCl v}
\ce{H2 ^}
\ce{CaCO3 ->[\Delta] CaO + CO2 ^}
\ce{N#N + 3H-H <=> 2NH3}
\ce{H-C#C-C#C-C#C-H}
\ce{Fe^{3+} + SCN- <=> [Fe(SCN)]^2+}
K_c=\frac{[\ce{NH3}]^2}{[\ce{N2}][\ce{H2}]^3}
\mathrm{pH}=-\log_{10}[\mathrm H^+]
\Delta G=\Delta H-T\Delta S
PV=nRT
\left(P+\frac{an^2}{V^2}\right)(V-nb)=nRT
E=h\nu=\frac{hc}{\lambda}
\hat H\psi=E\psi
\langle\psi|\phi\rangle
\bra{\psi}\ket{\phi}\braket{\psi|\phi}
i\hbar\frac{\partial}{\partial t}\Psi=\hat H\Psi
\nabla\cdot\mathbf E=\frac{\rho}{\varepsilon_0}
\nabla\times\mathbf B=\mu_0\mathbf J+\mu_0\varepsilon_0\frac{\partial\mathbf E}{\partial t}
\qty{5}{\metre}
\pu{123 kJ//mol}
\pu{5 m s-1}
\bar x=\frac1n\sum_{i=1}^nx_i
s=\sqrt{\frac{\sum(x_i-\bar x)^2}{n-1}}
\sigma^2=E[(X-\mu)^2]
f(x)=\frac{1}{\sigma\sqrt{2\pi}}e^{-\frac12\left(\frac{x-\mu}{\sigma}\right)^2}
z=\frac{\bar x-\mu}{\sigma/\sqrt n}
X\sim N(\mu,\sigma^2)
P(A\cup B)=P(A)+P(B)-P(A\cap B)
P(X=k)=\binom nkp^k(1-p)^{n-k}
\hat y=\hat\beta_0+\hat\beta_1x
\operatorname{Var}(X)=\operatorname{E}[X^2]-\operatorname{E}[X]^2
\operatorname*{arg\,max}_\theta L(\theta)
\operatorname{rank}(A)=2
\det(A-\lambda I)=0
\mathbf u\times\mathbf v=\begin{vmatrix}\mathbf i&\mathbf j&\mathbf k\\u_1&u_2&u_3\\v_1&v_2&v_3\end{vmatrix}
\|\mathbf v\|=\sqrt{v_1^2+v_2^2}
\lVert x\rVert\lvert y\rvert
\left\lfloor\frac n2\right\rfloor\left\lceil\frac n2\right\rceil
\big(\Big(\bigg(\Bigg(x\Bigg)\bigg)\Big)\big)
\sqrt[3]{27}=3
\sqrt{1+\sqrt{1+\sqrt{1+x}}}
\cfrac{1}{1+\cfrac{1}{1+\cfrac{1}{1+x}}}
\frac{\frac ab}{\frac cd}
\dfrac{1}{2}\tfrac12
\frac{dy}{dx}=\frac{dy}{du}\cdot\frac{du}{dx}
\sin^2\theta+\cos^2\theta=1
\tan\theta=\frac{\sin\theta}{\cos\theta}
\log_2 8=3
\ln e=1
\exp(x)\sinh x\cosh x\tanh x
\arcsin x\sec x\csc x\cot x
\max_{x\in S}f\min_xf\sup A\inf B
\limsup_{n\to\infty}a_n\liminf_{n\to\infty}b_n
\sum_{n=0}^\infty\frac{x^n}{n!}=e^x
\sum\limits_{i=1}^nx\int\limits_0^1x
\sum\nolimits_{i=1}^nx
A\xrightarrow{f}B\xleftarrow[g]{h}C
A\xrightarrow{\text{a long description of the reaction, with heat and light}}B
A\xrightarrow[\text{long words below the arrow here}]{\text{long words above the arrow here}}B
A\xrightleftharpoons{k}B
f\colon X\to Y
x\mapsto x^2
f\circ g
A^{\mathsf T}A^{-1}A^{\dagger}A^*
\underbrace{a}_{b}\overbrace{c}^{d}
x_1,x_2,\ldots,x_n
1+2+\cdots+n
a\cdot b\times c\div d\pm e\mp f\ast g
\infty\partial\nabla\ell\hbar\Re\Im\aleph
\leftarrow\rightarrow\Leftarrow\Rightarrow\leftrightarrow\uparrow\downarrow\mapsto
\bigl(\tfrac12\bigr)
\smash{x}+\smash{\frac ab}
\sqrt{\smash[b]{y}}
\phantom{x}y\hphantom{abc}z\vphantom{\frac12}w
\hspace{1em}x\hspace{-0.5em}y
a\;b\:c\,d\!e\quad f\qquad g~h\ i
\rlap{=}{\;/\;}
\llap{x}y
\raisebox{0.5em}{x}
\rule{2em}{0.4pt}
\frac{a}{b}\Big/\frac{c}{d}
\left[\left(a+b\right)c\right]
\mathbin{\#}\%\$\&\_\{\}
\textstyle\sum_i\displaystyle\sum_i\scriptstyle x
\large x\small y\Huge z
\genfrac{(}{)}{0pt}{}{n}{k}
{n\choose k}
{a\over b}
{}_nC_r
{}^{14}_{6}\mathrm C
\sideset{_a^b}{_c^d}\sum
\prescript{14}{6}{\mathrm C}
\LaTeX
\checkmark\square\blacksquare\star
\overline{\overline{A}\cdot B}
\overline{A+B}=\overline A\cdot\overline B
A\oplus B\odot C
\begin{array}{r}123\\+456\\\hline579\end{array}
\begin{array}{rl}2x+3y&=6\\\cline{1-2}x&=1\end{array}
\begin{cases}2x+y=5\\x-y=1\end{cases}
\left\{\begin{aligned}2x+y&=5\\x-y&=1\end{aligned}\right.
x\overset{R_2-2R_1}{\longrightarrow}y
\begin{bmatrix}1&2\\3&4\end{bmatrix}\xrightarrow{R_2\to R_2-3R_1}\begin{bmatrix}1&2\\0&-2\end{bmatrix}
\def\R{\mathbb R}x\in\R
\newcommand{\norm}[1]{\lVert#1\rVert}\norm x
\int u\,dv=uv-\int v\,du
\mathcal L\{f(t)\}=\int_0^\infty e^{-st}f(t)\,dt
\hat f(\xi)=\int_{-\infty}^\infty f(x)e^{-2\pi ix\xi}\,dx
O(n\log n)
T(n)=2T\!\left(\frac n2\right)+\Theta(n)
\underbrace{\begin{bmatrix}a\\b\end{bmatrix}}_{\mathbf v}
\overbrace{\underbrace{a+b}_x+c}^y
\text{日本語 français العربية}
\text{price: }\$5
\text{“quoted” – and — dashes…}
\text{don't}
\text{a & b}
a<b>c
\ket{0}\otimes\ket1
\begin{CD}A@>f>>B\\@VgVV@VVhV\\C@>>k>D\end{CD}
\displaystyle\lim_{n\to\infty}\left(1+\frac1n\right)^n=e
\int_0^{2\pi}\!\!\int_0^R\!\!r\,dr\,d\theta
\int\limits_{0}^{1}\!\!\!\int\limits_{0}^{1}\!\!\!\int\limits_{0}^{1}\!\!\!f\,dx\,dy\,dz=\int\!\!\!\int\!\!\!\int f
\href{https://ubc.ca}{x}
\url{https://ubc.ca}
\includegraphics{a.png}
\label{eq:1}x\ref{eq:1}
\hbox{a}\mbox{b}\text{c}
\overparen{AB}\overgroup{AB}\underparen{x}
\utilde{x}\underbar{x}
\mathstrut x\strut
\longdiv{x}
\enclose{circle}{x}
\phase{45^\circ}
\angl n
\reflectbox{x}
\textsf{a}\texttt{b}\textsc{c}\textrm{d}
\ce{RNO2 &<=>[+e] RNO2^{-.} \\ RNO2^{-.} &<=>[+e] RNO2^2-}
\ce{$K = \ce{\frac{[Hg^2+][Hg]}{[Hg2^2+]}}$}
\ce{NaOH(aq,$\infty$)}
\ce{H2O2 ->T[MnO2 as catalyst] H2O + O2}
\ce{^{235}_{92}U + ^{1}_{0}n -> ^{141}_{56}Ba + ^{92}_{36}Kr + 3^{1}_{0}n}
\ce{^{238}_{92}U -> ^{234}_{90}Th -> ^{234}_{91}Pa -> ^{234}_{92}U}
\frac{\cancel{(x-1)}(x+2)}{\cancel{(x-1)}}`
  .split('\n')
  .filter(Boolean)

export const drawings: Record<string, string> = {
  benzene: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120"><g stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="none"><line x1="60" y1="10" x2="103.3" y2="35"/><path d="M103.3 35V85L60 110 16.7 85V35Z"/><circle cx="60" cy="60" r="28"/></g><text x="60" y="8" text-anchor="middle" dominant-baseline="central" font-size="14" fill="currentColor">OH</text></svg>`,
  'wedge and charge': `<svg width="80" height="60" viewBox="0 0 80 60"><polygon points="10,10 40,28 38,32" fill="currentColor"/><text x="42" y="34" fill="#c00">N<tspan dy="-6" font-size="9">+</tspan></text></svg>`,
  flowchart: `<svg width="300" height="200" viewBox="-8 -8 300 200"><defs><marker id="ubc-3f9a-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L10 5L0 10z" fill="var(--ubc-color-text, currentColor)"/></marker></defs><g class="ubc-node" transform="translate(60, 20)"><rect x="-40" y="-15" width="80" height="30" rx="4" ry="4" fill="var(--ubc-color-surface, Canvas)" stroke="currentColor"/><text text-anchor="middle" dominant-baseline="middle"><tspan x="0" dy="0">Start &amp; go</tspan></text></g><path d="M60 35C60 60,60 60,60 85" fill="none" stroke="currentColor" stroke-dasharray="3, 3" marker-end="url(#ubc-3f9a-arrow)"/></svg>`,
  'orient reverse':
    '<svg width="9" height="9"><defs><marker id="ubc-a" orient="auto-start-reverse" preserveAspectRatio="xMidYMid meet"><path d="M0 0"/></marker></defs><path d="M0 0" marker-start="url(#ubc-a)"/></svg>',
  'scientific number': '<svg width="9" height="9"><path d="M1e-15 0L-3.5E+2 4"/></svg>',
  'font size px':
    '<svg width="9" height="9"><text font-size="12px" font-weight="bold" font-style="italic">x</text></svg>',
  'negative dy em': '<svg width="9" height="9"><text dy="-0.35em">x</text></svg>',
  rotate: '<svg width="9" height="9"><g transform="rotate(-45 10 10) translate(3,4)"><text>x</text></g></svg>',
  'width px decimal': '<svg width="123.4567px" height="45.5px"><path d="M0 0"/></svg>',
  'max width style': '<svg width="100%" viewBox="0 0 100 50"><path d="M0 0"/></svg>',
  'width em': '<svg width="12em" height="3em"><path d="M0 0"/></svg>',
  'width sci': '<svg width="1e2" height="10"><path d="M0 0"/></svg>',
  'wide 12000': '<svg width="12000" height="200"><path d="M0 0"/></svg>',
  'color-mix':
    '<svg width="9" height="9"><rect fill="color-mix(in srgb, var(--ubc-color-text, CanvasText) 12%, transparent)" width="1" height="1"/></svg>',
  oklch: '<svg width="9" height="9"><rect fill="oklch(0.7 0.1 200)" width="1" height="1"/></svg>',
  title: '<svg width="9" height="9"><title>Water</title><path d="M0 0"/></svg>',
  'paint-order': '<svg width="9" height="9"><text paint-order="stroke" stroke="white">x</text></svg>',
  letter: '<svg width="9" height="9"><text font-family="sans-serif">x</text></svg>',
  opacity: '<svg width="9" height="9"><g opacity=".5"><path stroke-miterlimit="10" d="M0 0"/></g></svg>',
  'vector-effect': '<svg width="9" height="9"><path vector-effect="non-scaling-stroke" d="M0 0"/></svg>',
  'marker-mid': '<svg width="9" height="9"><path marker-mid="url(#ubc-a)" d="M0 0"/></svg>',
  clip: '<svg width="9" height="9"><clipPath id="ubc-c"><rect width="1" height="1"/></clipPath></svg>',
  'four markers of 13 parts':
    '<svg width="9" height="9"><defs>' +
    Array.from(
      { length: 12 },
      (_, i) => `<marker id="ubc-${i}"><g><path d="M0 0"/><path d="M0 0"/><circle r="2"/><path d="M0 0"/></g></marker>`,
    ).join('') +
    '</defs><path d="M0 0"/></svg>',
  'emoji flag': '<svg width="9" height="9"><text>🏳️‍🌈 👩‍🔬 🇨🇦 🏴󠁧󠁢󠁳󠁣󠁴󠁿</text></svg>',
  'Thai, Hindi, Arabic': '<svg width="9" height="9"><text>น้ำ ที่ปรึกษา हिन्दी में العَرَبِيَّةُ नमस्ते</text></svg>',
  'hebrew niqqud': '<svg width="9" height="9"><text>בְּרֵאשִׁ֖ית בָּרָ֣א</text></svg>',
  'split tspans accents': '<svg width="9" height="9"><text>é ô</text></svg>',
  words: '<ol><li><strong>Step 1</strong>: a <code>b</code><ul><li>goes to <em>c</em></li></ul></li></ol>',
  'words p in li': '<ol><li><p>a</p></li></ol>',
  dl: '<dl><dt>C1</dt><dd>bonded to C2</dd></dl>',
  table: '<table><tr><td>a</td></tr></table>',
}
