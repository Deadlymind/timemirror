// A colour for every hour, mixed between the eight the app is built on
// (evenly to the eye, in OKLab). They are the scale of every picture here.

/** From midnight on, one flat colour an hour. */
export const sky = ["#2b2a63", "#232457", "#1c1e4b", "#15183f", "#564f62", "#a38881", "#f7c59f", "#face99", "#fcd792", "#ffe08a", "#ffe69e", "#ffedb1", "#fff3c4", "#ffe5a8", "#ffd78b", "#ffc96b", "#fab065", "#f59860", "#ee7e5a", "#cd6e6f", "#ac5d7c", "#8e4a86", "#6c407b", "#4c366f"] as const;

/** The same hours for thin lines and small shapes on the night: the dark ones are lifted until they can be seen. */
export const lit = ["#6b69aa", "#6e6dab", "#7271ad", "#6e6ea8", "#756f93", "#a38881", "#f7c59f", "#face99", "#fcd792", "#ffe08a", "#ffe69e", "#ffedb1", "#fff3c4", "#ffe5a8", "#ffd78b", "#ffc96b", "#fab065", "#f59860", "#ee7e5a", "#cd6e6f", "#ac5d7c", "#975e9b", "#8665a4", "#796aa9"] as const;

/** Night blues of the dial: above the line, below it, and the lines on it. */
export const night = { above: "#15183f", below: "#2b2a63", rule: "#3d3d7a", line: "#fff3c4", text: "#f1eefa", quiet: "#b9b4d6" } as const;
export const ink = "#1f1b3a";
export const coral = "#ee7e5a";
