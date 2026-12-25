// The equations that every test and every picture of maths uses: twelve each from first-year statistics, calculus, linear algebra,
// physics and chemistry, and two that a review found. The last ones are the small ones of the design page, which stand in a line.
export type Equation = { name: string; tex: string; block: boolean }

const block = (subject: string, all: Record<string, string>): Equation[] =>
  Object.entries(all).map(([name, tex]) => ({ name: `${subject}: ${name}`, tex, block: true }))

const statistics = block('statistics', {
  'standard deviation': String.raw`s = \sqrt{\frac{1}{n-1} \sum_{i=1}^{n} (x_i - \bar{x})^2}`,
  'distances from the mean': String.raw`\begin{aligned} \sum_{i=1}^{n} (x_i - \bar{x}) &= \sum_{i=1}^{n} x_i - n\bar{x} \\ &= n\bar{x} - n\bar{x} \\ &= 0 \end{aligned}`,
  'interval with t': String.raw`\bar{x} \pm t^{*} \frac{s}{\sqrt{n}}`,
  'interval with numbers': String.raw`6.8 \pm 2.064 \times \frac{1.2}{\sqrt{25}} = 6.8 \pm 0.50`,
  'degrees of freedom': String.raw`\nu \approx \frac{\left( \dfrac{s_1^2}{n_1} + \dfrac{s_2^2}{n_2} \right)^{2}}{\dfrac{(s_1^2 / n_1)^2}{n_1 - 1} + \dfrac{(s_2^2 / n_2)^2}{n_2 - 1}} = \frac{\left( \dfrac{1.2^2}{25} + \dfrac{0.9^2}{30} \right)^{2}}{\dfrac{(1.2^2 / 25)^2}{24} + \dfrac{(0.9^2 / 30)^2}{29}} \approx 43.8`,
  'uniform density': String.raw`f(x) = \begin{cases} \dfrac{1}{10} & \text{if } 0 \le x \le 10 \\ 0 & \text{otherwise} \end{cases}`,
  'covariance matrix': String.raw`\Sigma = \begin{bmatrix} \sigma_x^2 & \rho\,\sigma_x \sigma_y \\ \rho\,\sigma_x \sigma_y & \sigma_y^2 \end{bmatrix}`,
  'two sums of squares': String.raw`\sum_{i=1}^{n} (x_i - \bar{x})^2 \le \sum_{i=1}^{n} (x_i - \mu)^2`,
  'expected sum of squares': String.raw`\operatorname{E}\!\left[ \sum_{i=1}^{n} (x_i - \bar{x})^2 \right] = (n - 1)\,\sigma^2`,
  'interval of the quiz': String.raw`\bar{x} \pm 2.02 \, \frac{s}{\sqrt{n}}`,
  'interval with z': String.raw`\bar{x} \pm z^{*} \frac{\sigma}{\sqrt{n}}`,
  'normal density': String.raw`f(x) = \frac{1}{\sigma\sqrt{2\pi}}\, e^{-\frac{(x-\mu)^2}{2\sigma^2}}`,
})

const calculus = block('calculus', {
  'definition of a derivative': String.raw`f'(x) = \lim_{h \to 0} \frac{f(x+h) - f(x)}{h}`,
  'second derivative': String.raw`y'' - 3y' + 2y = 0`,
  'fundamental theorem': String.raw`\int_a^b f'(x)\,dx = \left. f(x) \right|_a^b = f(b) - f(a)`,
  'gaussian integral': String.raw`\int_{-\infty}^{\infty} e^{-x^2}\,dx = \sqrt{\pi}`,
  'taylor series': String.raw`f(x) = \sum_{n=0}^{\infty} \frac{f^{(n)}(a)}{n!}\,(x-a)^n`,
  'cancelled factor': String.raw`\frac{x^2 - 1}{x - 1} = \frac{\cancel{(x-1)}(x+1)}{\cancel{x-1}} = x + 1`,
  'integration by parts': String.raw`\boxed{\int u\,dv = uv - \int v\,du}`,
  'steps with align': String.raw`\begin{align} \int_0^1 (3x^2 - 2x)\,dx &= \left[ x^3 - x^2 \right]_0^1 \\ &= 0 \end{align}`,
  'partial derivatives': String.raw`\frac{\partial^2 u}{\partial t^2} = c^2 \nabla^2 u`,
  'cube root': String.raw`\frac{d}{dx}\sqrt[3]{x} = \frac{1}{3\sqrt[3]{x^2}}, \quad x \neq 0`,
  'underbrace': String.raw`\underbrace{1 + 2 + \cdots + n}_{n \text{ terms}} = \frac{n(n+1)}{2}`,
  'double integral': String.raw`\iint_D (x^2 + y^2)\,dA = \int_0^{2\pi}\!\!\int_0^R r^3\,dr\,d\theta`,
})

const algebra = block('linear algebra', {
  'system of equations': String.raw`\begin{cases} 2x + y - z = 8 \\ -3x - y + 2z = -11 \\ -2x + y + 2z = -3 \end{cases}`,
  'augmented matrix': String.raw`\left[\begin{array}{ccc|c} 2 & 1 & -1 & 8 \\ -3 & -1 & 2 & -11 \\ -2 & 1 & 2 & -3 \end{array}\right]`,
  'table with rules': String.raw`\begin{array}{|c||r:l|} \hline n & -n & n^2 \\ \hline\hline 1 & -1 & 1 \\ \hdashline 2 & -2 & 4 \\ \hline \end{array}`,
  'determinant': String.raw`\det(A) = \begin{vmatrix} a & b \\ c & d \end{vmatrix} = ad - bc`,
  'inverse': String.raw`A^{-1} = \frac{1}{ad - bc} \begin{pmatrix} d & -b \\ -c & a \end{pmatrix}`,
  'eigenvalues': String.raw`A\mathbf{v} = \lambda\mathbf{v} \iff \det(A - \lambda I) = 0`,
  'large matrix': String.raw`\begin{pmatrix} a_{11} & \cdots & a_{1n} \\ \vdots & \ddots & \vdots \\ a_{m1} & \cdots & a_{mn} \end{pmatrix}`,
  'dot product': String.raw`\vec{u} \cdot \vec{v} = \lVert \vec{u} \rVert \, \lVert \vec{v} \rVert \cos\theta`,
  'projection': String.raw`\operatorname{proj}_{\mathbf{u}} \mathbf{v} = \frac{\langle \mathbf{u}, \mathbf{v} \rangle}{\langle \mathbf{u}, \mathbf{u} \rangle}\,\mathbf{u}`,
  'span': String.raw`\operatorname{span}\{\mathbf{v}_1, \mathbf{v}_2\} = \{ c_1\mathbf{v}_1 + c_2\mathbf{v}_2 \mid c_1, c_2 \in \mathbb{R} \}`,
  'transpose': String.raw`(AB)^{\mathsf{T}} = B^{\mathsf{T}} A^{\mathsf{T}} \neq A^{\mathsf{T}} B^{\mathsf{T}}`,
  'block matrix': String.raw`M = \left(\begin{array}{c|c} A & 0 \\ \hline 0 & -B \end{array}\right)`,
})

const physics = block('physics', {
  'second law': String.raw`\sum \vec{F} = m\vec{a}`,
  'motion with alignat': String.raw`\begin{alignat}{2} v &= v_0 + at, & \qquad x &= x_0 + v_0 t + \tfrac{1}{2}at^2 \\ v^2 &= v_0^2 + 2a\,\Delta x, & \qquad \bar{v} &= \tfrac{1}{2}(v_0 + v) \end{alignat}`,
  'gravity': String.raw`\vec{F}_{12} = -G \frac{m_1 m_2}{r^2}\,\hat{r}_{12}`,
  'gauss': String.raw`\oint_S \vec{E} \cdot d\vec{A} = \frac{Q_{\text{enc}}}{\varepsilon_0}`,
  'maxwell with gather': String.raw`\begin{gather} \nabla \times \mathbf{E} = -\frac{\partial \mathbf{B}}{\partial t} \\ \nabla \cdot \mathbf{B} = 0 \end{gather}`,
  'schrodinger with equation': String.raw`\begin{equation} i\hbar\,\frac{\partial \Psi}{\partial t} = -\frac{\hbar^2}{2m}\,\nabla^2\Psi + V\Psi \end{equation}`,
  'lorentz factor': String.raw`\gamma = \frac{1}{\sqrt{1 - \dfrac{v^2}{c^2}}} \geq 1`,
  'units': String.raw`g = 9.81\ \mathrm{m\,s^{-2}} = -\ddot{y}`,
  'uncertainty': String.raw`\Delta x\,\Delta p \ge \frac{\hbar}{2}`,
  'cancelled units': String.raw`72\ \frac{\cancel{\mathrm{km}}}{\cancel{\mathrm{h}}} \times \frac{1000\ \mathrm{m}}{1\ \cancel{\mathrm{km}}} \times \frac{1\ \cancel{\mathrm{h}}}{3600\ \mathrm{s}} = 20\ \mathrm{m/s}`,
  'wave': String.raw`y(x,t) = A\sin(kx - \omega t + \varphi), \quad \omega = \frac{2\pi}{T}`,
  'average': String.raw`\overline{v^2} = \frac{3k_{\mathrm{B}}T}{m}, \qquad \langle v \rangle \ne \sqrt{\overline{v^2}}`,
})

const chemistry = block('chemistry', {
  'acetic acid': String.raw`\ce{CH3COOH(aq) + H2O(l) <=> CH3COO^-(aq) + H3O+(aq)}`,
  'acid constant': String.raw`K_\mathrm{a} = \frac{[\ce{CH3COO-}]\,[\ce{H3O+}]}{[\ce{CH3COOH}]} = 1.8 \times 10^{-5}`,
  'buffer': String.raw`\mathrm{pH} = \mathrm{p}K_\mathrm{a} + \log_{10} \frac{[\ce{CH3COO-}]}{[\ce{CH3COOH}]}`,
  'buffer with numbers': String.raw`\mathrm{pH} = 4.745 + \log_{10} \frac{0.20}{0.10} = 4.745 + 0.301 = 5.05`,
  'permanganate': String.raw`\ce{5Fe^2+(aq) + MnO4^-(aq) + 8H+(aq) -> 5Fe^3+(aq) + Mn^2+(aq) + 4H2O(l)}`,
  'equilibrium': String.raw`\ce{A <=> B}`,
  'isotope': String.raw`\ce{^{227}_{90}Th+}`,
  'heat over an arrow': String.raw`\ce{CaCO3(s) ->[\Delta] CaO(s) + CO2 ^}`,
  'words over and under an arrow': String.raw`\ce{N2 + 3H2 <=>[\text{Fe}][450\,^{\circ}\text{C}] 2NH3}`,
  'precipitate': String.raw`\ce{SO4^2- + Ba^2+ -> BaSO4 v}`,
  'gibbs energy': String.raw`\Delta G^{\circ} = \Delta H^{\circ} - T\,\Delta S^{\circ} = -RT\ln K`,
  'beta decay': String.raw`\ce{^{14}_{6}C -> ^{14}_{7}N + ^{0}_{-1}e- + \bar{\nu}_e}`,
})

/** What a review found: ordinary, and hard to draw. */
const more = block('more chemistry', {
  'fission': String.raw`\ce{^{235}_{92}U + ^{1}_{0}n -> ^{141}_{56}Ba + ^{92}_{36}Kr + 3^{1}_{0}n}`,
  'decay chain': String.raw`\ce{^{238}_{92}U ->[\alpha] ^{234}_{90}Th ->[\beta^-] ^{234}_{91}Pa ->[\beta^-] ^{234}_{92}U}`,
})

const inLine = Object.entries({
  'mean': String.raw`\bar{x} = 12`, 'square root': String.raw`\sqrt{4n}`, 'last value': String.raw`x_i`,
  'choice 1': String.raw`12 \pm 2.02 \times \dfrac{3}{40}`, 'choice 2': String.raw`12 \pm 2.02 \times \dfrac{3}{\sqrt{40}}`,
  'choice 3': String.raw`12 \pm 2.02 \times 3`, 'choice 4': String.raw`12 \pm \dfrac{3}{\sqrt{40}}`, 'standard error': String.raw`\frac{s}{\sqrt{n}}`,
  'permanganate ion': String.raw`\ce{MnO4-}`, 'iron ion': String.raw`\ce{Fe^2+}`, 'arrow alone': String.raw`\ce{->[\Delta]}`,
}).map(([name, tex]) => ({ name: `in a line: ${name}`, tex, block: false }))

export const equations: Equation[] = [...statistics, ...calculus, ...algebra, ...physics, ...chemistry, ...more, ...inLine]
