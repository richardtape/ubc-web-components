# Plot `ubc-plot`

Draws numbers as a line, a scatter, a histogram or a box plot. The same numbers are below it, as a table.

You write an ordinary table, and the element draws it. Without the script, the page shows the table.

## When not to use it

- To count words, such as answers or letter grades from A to F, use [ubc-chart](ubc-chart.md).
- When people need the exact numbers, use a table, such as [ubc-table](ubc-table.md). A plot shows a shape, a change or a difference.

## The smallest example

### A line for each city

[Example: A line for each city](examples/plot/smallest.html)

smallest.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Winnipeg has the coldest winter and the warmest July, Climate Science 201</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Climate Science 201">
    <h1>Winnipeg has the coldest winter and the warmest July</h1>
    <ubc-plot unit="°C">
      <table>
        <caption>Mean temperature of each month. Rounded, for this example.</caption>
        <thead><tr><th scope="col">Month</th><th scope="col">Vancouver</th><th scope="col">Halifax</th><th scope="col">Winnipeg</th></tr></thead>
        <tbody>
          <tr><th scope="row">Jan</th><td>4</td><td>-6</td><td>-16</td></tr>
          <tr><th scope="row">Feb</th><td>5</td><td>-5</td><td>-13</td></tr>
          <tr><th scope="row">Mar</th><td>7</td><td>-1</td><td>-6</td></tr>
          <tr><th scope="row">Apr</th><td>9</td><td>4</td><td>4</td></tr>
          <tr><th scope="row">May</th><td>13</td><td>10</td><td>12</td></tr>
          <tr><th scope="row">Jun</th><td>16</td><td>15</td><td>17</td></tr>
          <tr><th scope="row">Jul</th><td>18</td><td>19</td><td>20</td></tr>
          <tr><th scope="row">Aug</th><td>18</td><td>19</td><td>19</td></tr>
          <tr><th scope="row">Sep</th><td>15</td><td>15</td><td>13</td></tr>
          <tr><th scope="row">Oct</th><td>10</td><td>9</td><td>5</td></tr>
          <tr><th scope="row">Nov</th><td>6</td><td>4</td><td>-5</td></tr>
          <tr><th scope="row">Dec</th><td>4</td><td>-2</td><td>-13</td></tr>
        </tbody>
      </table>
    </ubc-plot>
  </ubc-app>
</body>
</html>
```

- **The heading is yours.** Write what the plot shows, such as “Winnipeg has the coldest winter”. A picture with a finding is easier to read than one with only a subject.
- **The caption** says what the numbers are, and where they come from. It is also the name of the picture for a screen reader.
- **The axes** take their words from the headings of the table, when a heading says it. `x-label` and `y-label` give other words.
- **The unit** goes in `unit`, and not in the cells. A cell with “4 °C” is not a number.

When the script comes, the table folds under “The numbers”. So the page can become shorter at that moment.

Escape the words of people in the HTML that your server writes. [The server of the whole app](app.md#escape) shows how.

## Choose a kind

Write `kind` on `ubc-plot`. Each kind reads the table in its own way.

For each kind, write one row of headings, with no merged cells. A cell with `rowspan` or `colspan` is a fault. In `<tfoot>` it is right, such as a line for the source. A row with only empty cells is left out.

- [`line`](#line) is the default. It shows a change, such as a temperature in each month.
- [`scatter`](#scatter) shows how two numbers go together, such as hours of study and a mark.
- [`histogram`](#histogram) shows how many values are low, in the middle or high.
- [`box`](#box) compares the middle and the spread of groups.

### Line

The first column is the place on the x axis. Each other column is a line.

The rows for a line

| Month | Vancouver | Winnipeg |
|---|---|---|
| Jan | 4 | -16 |
| Feb | 5 | -13 |

- The first column can have words, numbers or dates. Words stay in the order of the rows.
- Write a date as `2026-03`, `2026-03-02` or `2026-03-02 18:55`. The plot shows a time as you write it, and leaves out its zone.
- When most of the column is dates or numbers, another word there is a fault.
- An empty cell is a gap in the line. It is never 0.
- The axis of values does not always start at 0. Write `min="0"` when it must.
- The axis always holds each value. So `min` and `max` can make it longer, and never shorter. The console says when a value is beyond them.

### Scatter

The columns are x, y and the name of the group. Each row is a point. Without groups, leave out the third column.

The rows for a scatter

| Hours | Mark | Group |
|---|---|---|
| 2.5 | 63 | Came to the labs |
| 4 | 77 | Missed some labs |

- Start each name with a letter, such as “Group 2”. With only “2”, the plot reads the column as numbers.
- The x is a number or a date. Words are a fault.
- A row with no x or no y has no point.

### Two groups of students

[Example: Two groups of students](examples/plot/scatter.html)

scatter.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>More study goes with a higher mark, Climate Science 201</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Climate Science 201">
    <h1>More study goes with a higher mark</h1>
    <ubc-plot kind="scatter">
      <table>
        <caption>Hours of study in a week, and the mark. Made-up data.</caption>
        <thead><tr><th scope="col">Hours</th><th scope="col">Mark</th><th scope="col">Group</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>65</td><td>Came to the labs</td></tr>
          <tr><td>1</td><td>65</td><td>Came to the labs</td></tr>
          <tr><td>2.5</td><td>63</td><td>Came to the labs</td></tr>
          <tr><td>3.5</td><td>73</td><td>Came to the labs</td></tr>
          <tr><td>3.5</td><td>68</td><td>Came to the labs</td></tr>
          <tr><td>4</td><td>76</td><td>Came to the labs</td></tr>
          <tr><td>4.5</td><td>71</td><td>Came to the labs</td></tr>
          <tr><td>4.5</td><td>79</td><td>Came to the labs</td></tr>
          <tr><td>4.5</td><td>68</td><td>Came to the labs</td></tr>
          <tr><td>5</td><td>82</td><td>Came to the labs</td></tr>
          <tr><td>5.5</td><td>73</td><td>Came to the labs</td></tr>
          <tr><td>5.5</td><td>84</td><td>Came to the labs</td></tr>
          <tr><td>6</td><td>82</td><td>Came to the labs</td></tr>
          <tr><td>6.5</td><td>73</td><td>Came to the labs</td></tr>
          <tr><td>6.5</td><td>80</td><td>Came to the labs</td></tr>
          <tr><td>7</td><td>82</td><td>Came to the labs</td></tr>
          <tr><td>7</td><td>92</td><td>Came to the labs</td></tr>
          <tr><td>7</td><td>79</td><td>Came to the labs</td></tr>
          <tr><td>7.5</td><td>82</td><td>Came to the labs</td></tr>
          <tr><td>7.5</td><td>80</td><td>Came to the labs</td></tr>
          <tr><td>8</td><td>83</td><td>Came to the labs</td></tr>
          <tr><td>8</td><td>70</td><td>Came to the labs</td></tr>
          <tr><td>9</td><td>82</td><td>Came to the labs</td></tr>
          <tr><td>9.5</td><td>92</td><td>Came to the labs</td></tr>
          <tr><td>9.5</td><td>98</td><td>Came to the labs</td></tr>
          <tr><td>9.5</td><td>86</td><td>Came to the labs</td></tr>
          <tr><td>1</td><td>63</td><td>Missed some labs</td></tr>
          <tr><td>1</td><td>52</td><td>Missed some labs</td></tr>
          <tr><td>1.5</td><td>38</td><td>Missed some labs</td></tr>
          <tr><td>1.5</td><td>56</td><td>Missed some labs</td></tr>
          <tr><td>2</td><td>61</td><td>Missed some labs</td></tr>
          <tr><td>3</td><td>60</td><td>Missed some labs</td></tr>
          <tr><td>3</td><td>61</td><td>Missed some labs</td></tr>
          <tr><td>3</td><td>58</td><td>Missed some labs</td></tr>
          <tr><td>3</td><td>62</td><td>Missed some labs</td></tr>
          <tr><td>3.5</td><td>58</td><td>Missed some labs</td></tr>
          <tr><td>4</td><td>77</td><td>Missed some labs</td></tr>
          <tr><td>4.5</td><td>67</td><td>Missed some labs</td></tr>
          <tr><td>5</td><td>64</td><td>Missed some labs</td></tr>
          <tr><td>5</td><td>67</td><td>Missed some labs</td></tr>
          <tr><td>5.5</td><td>65</td><td>Missed some labs</td></tr>
          <tr><td>6</td><td>71</td><td>Missed some labs</td></tr>
          <tr><td>7.5</td><td>67</td><td>Missed some labs</td></tr>
          <tr><td>7.5</td><td>69</td><td>Missed some labs</td></tr>
          <tr><td>8.5</td><td>90</td><td>Missed some labs</td></tr>
          <tr><td>9</td><td>88</td><td>Missed some labs</td></tr>
          <tr><td>9.5</td><td>72</td><td>Missed some labs</td></tr>
          <tr><td>9.5</td><td>72</td><td>Missed some labs</td></tr>
        </tbody>
      </table>
    </ubc-plot>
  </ubc-app>
</body>
</html>
```

### Histogram

A histogram puts values into bins, such as marks from 40 to 49. The height of a bar is a count. Its axis always starts at 0, and `min` and `max` do nothing.

Here `unit` says what you count, such as `unit="students"`. There are two ways to write the table. Use ready bins when you have counts, and each value when you do not.

**Ready bins:** each row is a range, with its counts.

The rows for a histogram, with ready bins

| Mark | Section 101 | Section 102 |
|---|---|---|
| 40 to 49 | 3 | 6 |
| 50 to 59 | 7 | 13 |

- Write two ends in each range, and go from low to high. “40-49” and “80-84 (A-)” are right too.
- A row such as “Under 50” is a fault, because a bar needs two ends. Write “0 to 49”.
- For counts of single numbers, such as how many siblings, write “0-0”, “1-1” and “2-2” in `<th scope="row">`. With only “0”, “1” and “2”, it is a fault.
- Counts of words, such as letter grades, go in [ubc-chart](ubc-chart.md). Here the plot would read them as values.
- Bins of different widths show counts, not density. A wide bin then looks too important, so make all bins the same width.

**Each value:** each column is a group, and the element makes the bins.

The rows for a histogram or a box, with each value

| Clouds | Oceans |
|---|---|
| 52 | 69 |
| 60 | 72 |

- **A few whole numbers** have a bar each, also a number that nobody has. It is so when the highest is less than 20 above the lowest. The faces of a die have six bars.
- **All other values** go into bins with edges. A value on an edge is in the bin that starts there. So 50 is in “50 to under 60”. The last bin has both of its edges.
- `bins="8"` makes eight equal bins, from the lowest value to the highest, also for whole numbers. Without it, the edges are round numbers.
- A row can start with a name in `<th scope="row">`. A name with a range in it, such as “Lab 2 (10-11)”, reads as a bin.

All groups together make one set of bars. To compare the groups, use `layout="panels"`.

### The marks of two sections, in bins with edges

[Example: The marks of two sections, in bins with edges](examples/plot/histogram.html)

histogram.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Most marks are between 60 and 80, Climate Science 201</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Climate Science 201">
    <h1>Most marks are between 60 and 80</h1>
    <ubc-plot kind="histogram" unit="students">
      <table>
        <caption>How many students had each mark. Made-up data.</caption>
        <thead><tr><th scope="col">Mark</th><th scope="col">Section 101</th><th scope="col">Section 102</th></tr></thead>
        <tbody>
          <tr><th scope="row">40 to 49</th><td>3</td><td>6</td></tr>
          <tr><th scope="row">50 to 59</th><td>7</td><td>13</td></tr>
          <tr><th scope="row">60 to 69</th><td>14</td><td>17</td></tr>
          <tr><th scope="row">70 to 79</th><td>22</td><td>11</td></tr>
          <tr><th scope="row">80 to 89</th><td>12</td><td>8</td></tr>
          <tr><th scope="row">90 to 100</th><td>4</td><td>3</td></tr>
        </tbody>
      </table>
    </ubc-plot>
  </ubc-app>
</body>
</html>
```

### The rolls of a die, with a bar for each number

[Example: The rolls of a die, with a bar for each number](examples/plot/dice.html)

dice.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Each face of the die came up about five times, Climate Science 201</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Climate Science 201">
    <h1>Each face of the die came up about five times</h1>
    <ubc-plot kind="histogram" unit="rolls">
      <table>
        <caption>30 rolls of one die in class. Made-up data.</caption>
        <thead><tr><th scope="col">Face</th></tr></thead>
        <tbody>
          <tr><td>4</td></tr>
          <tr><td>5</td></tr>
          <tr><td>2</td></tr>
          <tr><td>3</td></tr>
          <tr><td>3</td></tr>
          <tr><td>4</td></tr>
          <tr><td>5</td></tr>
          <tr><td>6</td></tr>
          <tr><td>3</td></tr>
          <tr><td>4</td></tr>
          <tr><td>5</td></tr>
          <tr><td>6</td></tr>
          <tr><td>2</td></tr>
          <tr><td>3</td></tr>
          <tr><td>2</td></tr>
          <tr><td>6</td></tr>
          <tr><td>1</td></tr>
          <tr><td>6</td></tr>
          <tr><td>4</td></tr>
          <tr><td>5</td></tr>
          <tr><td>1</td></tr>
          <tr><td>5</td></tr>
          <tr><td>1</td></tr>
          <tr><td>1</td></tr>
          <tr><td>4</td></tr>
          <tr><td>3</td></tr>
          <tr><td>5</td></tr>
          <tr><td>1</td></tr>
          <tr><td>3</td></tr>
          <tr><td>2</td></tr>
        </tbody>
      </table>
    </ubc-plot>
  </ubc-app>
</body>
</html>
```

### Box

A box holds the middle half of a group. The thick line in it is the middle value. The thin lines on its two sides are the whiskers.

The values are on the x axis. So `x-label` names the values, such as “Mark”.

The table can have each value, as for a histogram. Or it has five numbers for each group:

The rows for a box, with five numbers

| Group | Lowest | Quarter | Middle | Three quarters | Highest |
|---|---|---|---|---|---|
| Clouds | 52 | 67 | 71 | 79 | 91 |
| Oceans | 69 | 75.5 | 79 | 81.5 | 88 |

Write the name of the group in `<th scope="row">`. The five numbers go from low to high.

#### Quartiles

The two ends of the box are quartiles. A quarter of the values is below the first one, and a quarter is above the last one.

A quartile can be between two values. For 1, 2, 3 and 4, the quartiles are 1.75 and 3.25. `QUARTILE.INC` of Excel does the same, and it is the default of R and NumPy.

Some textbooks use another way, and get other numbers. If your course does so, work out the five numbers yourself and write them in the table.

#### Whiskers

- Without a setting, the whiskers go to the lowest and the highest value.
- `whiskers="1.5"` is Tukey’s rule. A whisker ends at the last value within 1.5 times the length of the box. Each value beyond is a point.
- Tukey’s rule needs each value. With only five numbers it does nothing, and the console says so.

### The marks of four groups

[Example: The marks of four groups](examples/plot/box.html)

box.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Oceans has the highest middle mark and the least spread, Climate Science 201</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Climate Science 201">
    <h1>Oceans has the highest middle mark and the least spread</h1>
    <ubc-plot kind="box" x-label="Mark">
      <table>
        <caption>Marks of four lab groups, 15 students in each. Made-up data.</caption>
        <thead><tr><th scope="col">Clouds</th><th scope="col">Oceans</th><th scope="col">Forests</th><th scope="col">Ice</th></tr></thead>
        <tbody>
          <tr><td>52</td><td>69</td><td>39</td><td>58</td></tr>
          <tr><td>60</td><td>72</td><td>46</td><td>63</td></tr>
          <tr><td>63</td><td>74</td><td>51</td><td>66</td></tr>
          <tr><td>66</td><td>75</td><td>55</td><td>68</td></tr>
          <tr><td>68</td><td>76</td><td>57</td><td>70</td></tr>
          <tr><td>69</td><td>77</td><td>60</td><td>71</td></tr>
          <tr><td>71</td><td>78</td><td>62</td><td>73</td></tr>
          <tr><td>71</td><td>79</td><td>64</td><td>74</td></tr>
          <tr><td>74</td><td>80</td><td>66</td><td>75</td></tr>
          <tr><td>76</td><td>80</td><td>69</td><td>77</td></tr>
          <tr><td>78</td><td>81</td><td>72</td><td>78</td></tr>
          <tr><td>80</td><td>82</td><td>75</td><td>80</td></tr>
          <tr><td>83</td><td>84</td><td>79</td><td>82</td></tr>
          <tr><td>86</td><td>86</td><td>84</td><td>85</td></tr>
          <tr><td>91</td><td>88</td><td>90</td><td>89</td></tr>
        </tbody>
      </table>
    </ubc-plot>
  </ubc-app>
</body>
</html>
```

## Choose a layout

Write `layout` on `ubc-plot`. The table stays the same.

- `layout="plain"` is the default: one picture. Use it on most pages.
- `layout="reader"` adds a slider, and shows the values of one place in large type. Use it when students look up values, or when you talk about one place at a time.
- `layout="panels"` gives each group a small plot, all on one scale. Use it when lines cross too much, or to compare groups.

### Reader: one month at a time

[Example: Reader: one month at a time](examples/plot/reader.html)

reader.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Winnipeg has the coldest winter and the warmest July, Climate Science 201</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Climate Science 201">
    <h1>Winnipeg has the coldest winter and the warmest July</h1>
    <ubc-plot layout="reader" unit="°C">
      <table>
        <caption>Mean temperature of each month. Rounded, for this example.</caption>
        <thead><tr><th scope="col">Month</th><th scope="col">Vancouver</th><th scope="col">Halifax</th><th scope="col">Winnipeg</th></tr></thead>
        <tbody>
          <tr><th scope="row">Jan</th><td>4</td><td>-6</td><td>-16</td></tr>
          <tr><th scope="row">Feb</th><td>5</td><td>-5</td><td>-13</td></tr>
          <tr><th scope="row">Mar</th><td>7</td><td>-1</td><td>-6</td></tr>
          <tr><th scope="row">Apr</th><td>9</td><td>4</td><td>4</td></tr>
          <tr><th scope="row">May</th><td>13</td><td>10</td><td>12</td></tr>
          <tr><th scope="row">Jun</th><td>16</td><td>15</td><td>17</td></tr>
          <tr><th scope="row">Jul</th><td>18</td><td>19</td><td>20</td></tr>
          <tr><th scope="row">Aug</th><td>18</td><td>19</td><td>19</td></tr>
          <tr><th scope="row">Sep</th><td>15</td><td>15</td><td>13</td></tr>
          <tr><th scope="row">Oct</th><td>10</td><td>9</td><td>5</td></tr>
          <tr><th scope="row">Nov</th><td>6</td><td>4</td><td>-5</td></tr>
          <tr><th scope="row">Dec</th><td>4</td><td>-2</td><td>-13</td></tr>
        </tbody>
      </table>
    </ubc-plot>
  </ubc-app>
</body>
</html>
```

### Panels: a plot for each city

[Example: Panels: a plot for each city](examples/plot/panels.html)

panels.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Winnipeg has the coldest winter and the warmest July, Climate Science 201</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Climate Science 201">
    <h1>Winnipeg has the coldest winter and the warmest July</h1>
    <ubc-plot layout="panels" unit="°C">
      <table>
        <caption>Mean temperature of each month. Rounded, for this example.</caption>
        <thead><tr><th scope="col">Month</th><th scope="col">Vancouver</th><th scope="col">Halifax</th><th scope="col">Winnipeg</th></tr></thead>
        <tbody>
          <tr><th scope="row">Jan</th><td>4</td><td>-6</td><td>-16</td></tr>
          <tr><th scope="row">Feb</th><td>5</td><td>-5</td><td>-13</td></tr>
          <tr><th scope="row">Mar</th><td>7</td><td>-1</td><td>-6</td></tr>
          <tr><th scope="row">Apr</th><td>9</td><td>4</td><td>4</td></tr>
          <tr><th scope="row">May</th><td>13</td><td>10</td><td>12</td></tr>
          <tr><th scope="row">Jun</th><td>16</td><td>15</td><td>17</td></tr>
          <tr><th scope="row">Jul</th><td>18</td><td>19</td><td>20</td></tr>
          <tr><th scope="row">Aug</th><td>18</td><td>19</td><td>19</td></tr>
          <tr><th scope="row">Sep</th><td>15</td><td>15</td><td>13</td></tr>
          <tr><th scope="row">Oct</th><td>10</td><td>9</td><td>5</td></tr>
          <tr><th scope="row">Nov</th><td>6</td><td>4</td><td>-5</td></tr>
          <tr><th scope="row">Dec</th><td>4</td><td>-2</td><td>-13</td></tr>
        </tbody>
      </table>
    </ubc-plot>
  </ubc-app>
</body>
</html>
```

In panels, a box plot shows each value as a circle. It does so when the table has each value, and no group has more than 40.

### Many lines, many values

- There are four looks for a line or a group of points. With more than four, the plot uses `panels` by itself, and the console says so.
- With more than 2,000 values, the plot can be slow, and the console says so. Give it fewer, such as the mean of each day.

## When a number is wrong

- A wrong table shows as a table, with no picture. The console says what the fault is, and most times in which row.
- With wrong `data`, the last good plot stays. The console says where the first wrong value is. It says so only one time for each plot.
- “1,000” is a thousand. “1,5” is a fault, because it can mean two numbers. Write “1.5”.
- With nothing to draw, the plot says “No data yet”.

## Data from a script

A script sets `data`. Then the plot does not read the rows of a table, and makes the table under “The numbers” itself.

- **Line and scatter:** `{ series: [{ name: 'Air', points: [['2026-03-02', 7.1], ['2026-03-03', null]] }] }`. Each point is x, then y. In a line, `null` is a gap.
- **Histogram and box:** `{ series: [{ name: 'Clouds', values: [52, 60, 63] }] }`. For ready bins or five numbers, write a table.
- A series can also have `lang`, the language of its name, such as `lang: 'ar'`. In a table, write `lang` on the heading.
- Keep a table with only a `<caption>` in the HTML. The picture takes its name from it.
- Write `x-label`, `y-label` and `unit` in the HTML too. Then their room is there before the data.

### Live values

Set all of the data again each time. The marks move to their new places in a fifth of a second. For a person who asks for less motion, they are there at once.

- Send local time, such as `2026-03-02 18:55`. The plot shows a time as it is written. `toISOString()` writes UTC, so the hours would be wrong.
- With more than one series, the first data can add a key above the picture. The page below then moves down by a line.
- In `reader`, the slider keeps its place when new data comes. If that place is gone, it goes to the nearest one.
- Add a Pause button when the plot changes by itself. The example has one.
- The plot does not announce new data to a screen reader. When a change matters, say it in words on the page.

### New values arrive

[Example: New values arrive](examples/plot/live.html)

live.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>The pond warms more slowly than the air, Climate Science 201</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="live.js"></script>
</head>
<body>
  <ubc-app name="Climate Science 201">
    <h1>The pond warms more slowly than the air</h1>
    <ubc-plot unit="°C" x-label="Time">
      <table>
        <caption>Temperature at the pond this morning. Made-up data.</caption>
      </table>
    </ubc-plot>
    <p><button class="quiet" id="pause">Pause</button></p>
  </ubc-app>
</body>
</html>
```

live.js:

```js
// Shows new values as they arrive. Give the plot all of its data each time.
const plot = document.querySelector('ubc-plot')
const pause = document.querySelector('#pause')
const air = []
const pond = []

// This example makes up its values. In your app they come from the server:
//   new EventSource('/pond').onmessage = (event) => { plot.data = JSON.parse(event.data) }
function measure() {
  if (pause.textContent === 'Continue') return
  const minutes = air.length * 10
  const time = `2026-05-04 ${String(8 + Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
  air.push([time, Math.round(90 + 60 * Math.sin(minutes / 150) + 6 * Math.sin(minutes)) / 10])
  // The sensor in the pond gave no value for a moment. The line has a gap there.
  pond.push([time, air.length === 9 ? null : Math.round(80 + 25 * Math.sin(minutes / 190)) / 10])
  plot.data = { series: [{ name: 'Air', points: air }, { name: 'Pond', points: pond }] }
  if (air.length === 24) clearInterval(timer)
}
const timer = setInterval(measure, 700)
measure()

// People can stop anything that moves by itself.
pause.addEventListener('click', () => {
  pause.textContent = pause.textContent === 'Pause' ? 'Continue' : 'Pause'
})
```

## On a projector

Put the plot in [ubc-stage](ubc-stage.md). It fills the space, and its words become large. The caption goes below the picture.

“The numbers” do not show there. Give students the same plot on a page of their own, so that each person can read the table.

### The answers of a class arrive

[Example: The answers of a class arrive](examples/plot/projector.html)

projector.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>How long did you sleep last night?, projector</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="projector.js"></script>
</head>
<body>
  <ubc-stage>
    <h1 slot="title">How long did you sleep last night?</h1>

    <ubc-plot kind="histogram" unit="students" x-label="Hours of sleep">
      <table>
        <caption>The answers of this class. Made-up data.</caption>
      </table>
    </ubc-plot>

    <p slot="aside">Answer at <strong>poll.example.ca</strong></p>
    <p slot="aside">Code <code>KMPT</code></p>
  </ubc-stage>
</body>
</html>
```

projector.js:

```js
// Shows the answers of a class as they arrive. Give the plot all of its data each time, and it moves to the new values.
const plot = document.querySelector('ubc-plot')

// This example makes up its answers. In your app they come from the server:
//   new EventSource('/answers').onmessage = (event) => { plot.data = JSON.parse(event.data) }
const answers = [
  [4, 5.5, 6, 6.5, 7, 7, 7.5, 8, 8, 9.5],
  [5, 6, 6, 6.5, 7, 7, 7, 7.5, 8, 8, 8.5, 9],
  [4.5, 5.5, 6, 6.5, 6.5, 7, 7, 7.5, 7.5, 7.5, 8, 8, 8, 8.5, 9, 9],
]
const values = []

function more() {
  values.push(...answers.shift())
  plot.data = { series: [{ name: 'Hours of sleep', values }] }
  // It stops after a few seconds. A page that goes on needs a button that stops it.
  if (answers.length) setTimeout(more, 1500)
}
more()
```

## Colours

Each of the four series has its own colour, its own shape and, in a line, its own dash. So nobody needs the colours to tell them apart.

- `--ubc-plot-1` to `--ubc-plot-4` are the four colours. The first one follows the main colour of your page.
- `--ubc-plot-bar` is for the bars and the boxes, and `--ubc-plot-grid` for the thin lines behind.
- `--ubc-plot-line-width` and `--ubc-plot-point-size` make the marks thicker or larger.

After a change, run [the check of your colours](themes.md). It measures each plot colour against the page. It does not compare the four colours, so look at them side by side.

## Pointer, keyboard and screen reader

- A pointer or a tap on the picture shows the values that are near. Escape hides them.
- With a keyboard, “The numbers” opens the table. In `reader`, the arrow keys move the slider from place to place.
- For a screen reader, the picture has a name and no values. The table has the values. For a histogram or a box, the element adds the counts or the five numbers. With `data` from a script, the table has only those.
- The slider says its place in words, such as “Jul: Vancouver 18 °C, Halifax 19 °C, Winnipeg 20 °C”.

### What we tested, and what not

Our tests use a browser on a computer. They cover the keyboard, light and dark, forced colours and large text. They also cover the width of a phone and the size of a projector.

One person tried it on a real phone. We did not test it with a real screen reader or a real projector. Try your page there before a class depends on it.

## What it does not have

- It has no line of best fit, no logarithmic axis, no pie and no zoom.
- It has no second axis of values, and it will not get one. Two scales in one picture mislead: they can make any two lines look alike.

## How it works

A line, scatter, histogram or box plot. It always has its numbers as a table, under "The numbers".

Put a table in it, or give it `data`. Do not do both: the plot does not read the rows of its table after the app sets `data`. The caption of the table is the name of the picture, also with `data`.

Before there is data, it keeps the room of the picture and of "The numbers". The first data can still add a key, the words of an axis from a heading, or room for many groups. Give `x-label`, `y-label` and `unit` to have those words from the start.

A quartile is between two values, by linear interpolation, as in `QUARTILE.INC` of Excel. A bin has its lower edge and not its upper one, and the last bin has both. A bar for one whole number has that number only.

## Reference

### Settings

Write these in the HTML, as attributes. In a script, each one is also a property: `element.kind = '…'`. The value `null` removes it.

| Name | Value | What it does |
|---|---|---|
| `kind` | `"line" \| "scatter" \| "histogram" \| "box"` | What it draws. The default is "line". |
| `layout` | `"plain" \| "reader" \| "panels"` | How it stands. The default is "plain". |
| `x-label`, in a script `xLabel` | `string` | The words below the x axis. The default is the heading of the first column, when it says that. |
| `y-label`, in a script `yLabel` | `string` | The words above the y axis. The default is the heading of the only column of values. |
| `unit` | `string` | The unit of the values, such as "°C". In a histogram it is what is counted, such as "students". |
| `min` | `number` | The low end of the axis of values. The axis always holds each value, so it can start lower. On a histogram it does nothing: that always starts at 0. |
| `max` | `number` | The high end of the axis of values. The axis always holds each value, so it can end higher. On a histogram it does nothing. |
| `bins` | `number` | How many bins a histogram has, from 1 to 100. Without it, whole numbers with less than 20 from the lowest to the highest have a bar for each number. For all else, the default follows the number of values. |
| `whiskers` | `"all" \| "1.5"` | Where the whiskers of a box end. "all" is the default: at the lowest and the highest value. With "1.5" they end within 1.5 times the length of the box, and each value beyond is a point. |

### Data

Set these in a script. They are not attributes.

| Name | Type | What it does |
|---|---|---|
| `data` | `PlotData \| undefined` | The data, as `{ series: [{ name, points }] }` for a line and a scatter, and `{ series: [{ name, values }] }` for a histogram and a box. Give all of it each time. A point is `[x, y]`. The x is a number, an ISO date such as "2026-03-02", or a word. A y of `null` breaks the line. A series can also have `lang`, the language of its name, such as "ar". When a value is wrong, the plot keeps the last good data of this kind. The console names the first wrong value. |

### Events

Each event bubbles. Its data is in `event.detail`.

| Name | Type | When it happens |
|---|---|---|
| `ubc-refit` | `CustomEvent<null>` | The plot needs more or less space than before. `<ubc-stage>` uses this. |

### Slots

| Slot | What goes in it |
|---|---|
| No name | A table with a row for each place, and a column for each series. It shows when the script does not load. The plot follows each change in it. |

## Change its look

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Values of ubc-plot

Each one changes only this element.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-plot-1` | The first colour of ubc-plot. Keep each of the four 3 to 1 on the page. | `var(--ubc-color-action)` |
| `--ubc-plot-2` | The second colour of ubc-plot. | `light-dark(#d4580a, #e76624)` |
| `--ubc-plot-3` | The third colour of ubc-plot. | `light-dark(#00a088, #00a888)` |
| `--ubc-plot-4` | The fourth colour of ubc-plot. | `light-dark(#8a3ffc, #c77dff)` |
| `--ubc-plot-bar` | The bars of a histogram and the boxes of a box plot. | `var(--ubc-plot-1, var(--ubc-color-action))` |
| `--ubc-plot-grid` | The thin lines behind the marks. | `var(--ubc-color-line)` |
| `--ubc-plot-line-width` | The thickness of a line. It follows the size of the words. | `calc(1.5px + 0.07em)` |
| `--ubc-plot-point-size` | The width of a point. It follows the size of the words. | `0.6em` |

### Shared values that it uses

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-control-edge` | The edge of an input and of a quiet button. | `var(--ubc-color-control)` |
| `--ubc-control-edge-width` | The thickness of that edge. | `2px` |
| `--ubc-control-height` | The least height of a button and of an input. Keep it at 44 px or more. | `3rem` |
| `--ubc-control-radius` | The corners of a button and of an input. | `var(--ubc-radius)` |
| `--ubc-button-weight` | The weight of the words on a button. | `700` |
| `--ubc-button-quiet-text` | The words on a quiet button. | `var(--ubc-color-text)` |

### Base values that it uses

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-text-s`, `--ubc-text-m`, `--ubc-space-2`, `--ubc-space-4`, `--ubc-radius`, `--ubc-color-page`, `--ubc-color-text`, `--ubc-color-muted`, `--ubc-color-line`, `--ubc-color-control`, `--ubc-color-action`, `--ubc-color-focus`

### Values to read, and not to set

An element sets these for the elements inside it.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-stage-size` | Read only. The size of the words in the content of ubc-stage. Outside a stage it has no value, so the fallback applies. | `var(--ubc-text-m)` |

### Parts

Use a part only when no named value does what you need. Write `ubc-plot::part(caption)` in your stylesheet.

| Part | What it is |
|---|---|
| `caption` | The caption of the table. |
| `key` | The names of the series, each with its line and its shape. |
| `picture` | The box with the picture. |
| `tip` | The values near the pointer. |
| `numbers` | The part that opens to show the table. |
