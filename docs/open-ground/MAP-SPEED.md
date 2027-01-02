# How fast the map of the four places draws

2027-01-02, MacBook with M1 and 8 GB, 1920 by 1080, headless Chromium with no frame
limit, `dev/place.html?pixel=1`. Three runs of about 2.5 seconds each. Other programs
ran on the machine. The aim is 120 frames a second (8.3 ms), under 60 draw calls, and no
frame above 16 ms while zooming or placing.

| View | Draws | Faces | Median ms | 99 in 100, ms | Worst ms |
|---|---|---|---|---|---|
| Mumbai, whole | 9 | 202k | 4.8, 4.8, 5.1 | 12.1, 13.3, 17.0 | 14.2, 14.9, 33.5 |
| Mumbai, 9 km | 12 | 769k | 5.2, 5.9, 4.9 | 14.8, 11.9, 11.9 | 17.0, 13.3, 13.9 |
| Mumbai, 3 km | 15 | 1229k | 4.8, 5.0, 4.9 | 10.8, 12.4, 12.0 | 14.3, 16.1, 15.4 |
| Mumbai, street 500 m | 14 | 442k | 2.6, 2.6, 2.6 | 6.3, 4.6, 7.9 | 10.8, 10.7, 10.9 |
| Faridabad, whole | 9 | 174k | 4.9, 6.4, 6.3 | 10.7, 14.6, 14.8 | 12.7, 16.9, 16.6 |
| All four | 9 | 365k | 4.8, 5.0, 5.2 | 12.2, 14.6, 16.7 | 14.0, 24.4, 32.3 |
| Zoom, all four to street | 16 | 1456k | 5.1, 5.2, 5.3 | 22.4, 16.7, 22.4 | 23.9, 27.1, 24.5 |
| Placing near Faridabad | 16 | 702k | 7.4, 7.2, 7.3 | 26.4, 25.8, 32.4 | 38.1, 31.0, 43.9 |
| Faridabad, 12 rounds on | 9 | 181k | 7.6, 7.7, 7.8 | 24.9, 25.6, 29.1 | 25.4, 26.7, 32.8 |
| Look: travel, Mumbai | 14 | 204k | 7.6, 7.6, 7.3 | 26.1, 25.8, 26.5 | 26.6, 30.8, 33.1 |

**Met:** the median in every view, and the draw calls. **Not met:** no frame above 16 ms.
Zooming and placing still have single frames of 24 to 44 ms, and the travel look of 27 to 33.

## What was slow, and what it took

- **The first time a thing was drawn** the graphics card made its shader ready, in the
  middle of play. One run each, worst frame before and after: zoom 1114 to 32 ms, placing
  2700 to 27, travel look 2854 to 22. Everything is now drawn once, unseen, while the map loads.
- **The ground shader** worked out land that nobody sees. Three pairs each, medians:
  Mumbai whole 7.4, 8.1, 8.0 to 5.5, 5.5, 5.5; Faridabad whole 6.9, 6.8, 7.1 to 5.8, 5.5, 5.8.
- **The travel look** searched all quarters at every point of the picture. Each cell now
  knows its nearest two. One run each on a second pass: median 8.5 to 6.1 ms. It went in
  together with the first fix, so its own share is not proved.

**What is left.** Moving a building over Mumbai and handing the picture over takes the
processor 0.6 ms in the median and 1.7 ms at worst (60 moves, one run), so the slow frames
left in placing are spent on the graphics card. Which part of the picture costs them is not known yet.
The table was taken before the walks went round the water (engine rules 6); it was not taken again.
