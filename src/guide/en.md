# CRFS Camp App: How-To Guide for Organizers

## Getting started

Everything organizers change on the camp website happens in one place: the **admin area**, at your site's address followed by **/admin**. For now that's the test site, [crfs-camp.vercel.app/admin](https://crfs-camp.vercel.app/admin). You never need to touch code.

Shorter handouts to share, each in English and Chinese: the [Leader Quick Guide](https://claude.ai/artifact/VQa3DxYdx8tDMVzhkEXx1m) and [How to Sign Up (for Parents)](https://claude.ai/artifact/LQcimvfpvtbFu7J1sWAJNu).

The website has two sides:

- **The public site** is what families see: the home page, camp sign-up, schedule, photo albums, Build-A-Star, Watch, Donate and Contact. It comes in English and Simplified Chinese.
- **The admin area** is where you set up camps, see sign-ups, post updates, upload photos and approve Build-A-Star entries.

### Who can do what

| Role | What they can do |
| --- | --- |
| Organizer | Everything in the admin area: camps, sign-ups, payments, updates, photos, Build-A-Star, site settings. |
| Leader | Take attendance, check kids in, and add photos for the camps they lead. They can open the admin area but see only their own camps. |
| Parent or guardian | Sign up their children, see tickets, schedule and photos. They cannot open the admin area. |

### Signing in

Nobody needs a password.

1. Go to the site and tap **Sign in**.
2. Choose **Continue with Google**, or type your email and tap the button to get a sign-in link.
3. Open the email and tap the link within 15 minutes. Each link works once.
4. Once signed in, go to **/admin**. You can also use the links under **My account**.

Already on the **/admin** sign-in page? Tap **Sign in with Google** at the top. A small Google window opens; pick your account and it closes and takes you straight into the admin area.

![The sign-in page: type your email to get a sign-in link](/api/guide-images/phone-signin.webp)

### Making someone an organizer or leader

Everyone starts as a parent. To give a new helper more access:

1. Ask them to sign in to the site once, so their account exists.
2. In the admin area, open **Website & people → People** and click their email.
3. Change **Role** to **Organizer** or **Leader**, then click **Save**.
4. For a leader, also open each camp they lead and add them under **Leaders** (see the next section).

![The People list, showing each person's role](/api/guide-images/admin-users.webp)

### The home page

The first page of the admin area is built around what you do most:

- **Needs you**: how many sign-ups are waiting for an e-transfer, how many refunds you owe, and how many Build-A-Star entries need approval. Click one to jump straight to that list. A ✓ means you're all caught up.
- **Quick actions**: **Post an update**, **Add photos**, **Take attendance** and **Add a camp**.
- **Camps this season**: a card for each camp with its dates, how many have signed up out of its capacity, and how many have paid or are still waiting. Each card links to that camp's **Sign-ups**, **Edit camp & schedule**, and **Download list** (a spreadsheet of every child with allergies, medical notes, emergency contacts, parent details and consents).
- **Everything else**: every other page, in plain words.

![The admin home page: what needs you, quick actions, and a card for each camp](/api/guide-images/admin-dashboard.webp)

Leaders see only their own camps, with attendance and photos.

The menu on the left (☰) has the same pages in four groups:

| Menu group | What's in it |
| --- | --- |
| Sign-ups | Sign-ups, Children, Sign-up settings |
| Camps | Seasons, Camps, Updates, Photos |
| Build-A-Star | Stars, Contests, Votes |
| Website & people | Performance team, Videos, Camp sponsors, People, Pictures, Contact and donations, Sponsor page |

**Tip: writing in two languages.** Fields like camp names and descriptions can hold an English and a Chinese version. Use **Writing in** at the top right of the admin area to switch between English and 简体中文. If the Chinese is left empty, the site shows the English.

**Tip: the admin area in Chinese.** Click your picture at the top right, open **Account**, and set the admin area's **Language** to 中文. Every menu, label and help line switches to Chinese.

## Setting up a summer: seasons and camps

Each summer is a **season** (for example, "Summer 2027"), and each season holds its **camps**. Set up the season first, then add its camps. Nothing is hard-coded, so you repeat this every year.

### Create the season

1. Open **Camps → Seasons** and click **Create New**.
2. Fill in **Name** (like "CRFS Summer Camps 2027") and **Year**.
3. Set **Sign-up opens** and **Sign-up closes**. Families can only sign up between these dates; before, the sign-up page says when it opens, and after, it says sign-up is closed.
4. Optionally upload a **Poster**.
5. Leave **Status** on **Draft (hidden)** while you work. Switch it to **Published** when you're ready for families to see it, then click **Save**.

![A season: name, year, status and sign-up dates](/api/guide-images/admin-season.webp)

The site always shows the newest published season. When a summer is over, set its status to **Archived**.

**Next year in one click.** Open last summer's season and press **Copy to next year** in the right-hand column. It makes next year's season as a draft, with a copy of every camp: names and descriptions in both languages, schedules, prices, ages, capacity and leaders. Dates move forward 52 weeks, so each camp starts on the same weekday. Sign-ups, photos and updates stay with the old season. Check the dates, then publish.

### Add a camp

1. Open **Camps → Camps** and click **Create New**.
2. Choose the **Season** and type the camp's **Name** and a short **Summary**.
3. Set the **Start date** and **End date**.
4. Fill in **Min age** and **Max age**. The sign-up form turns away a child who is too young or too old on the first day of camp.
5. Set **Capacity** (the number of campers). Families see the spots left, and the camp shows as **Full** when they're gone. Leave it empty for no limit.
6. Set the **Price** in Canadian dollars per camper.
7. Add the **Location** and a longer **Description**.
8. Under **Leaders**, pick the leaders for this camp. Only people whose role is Leader appear here.
9. Click **Save**.

![Editing a camp: season, name, dates, ages, capacity and price, with the album and absence-email settings on the right](/api/guide-images/admin-camp.webp)

Two settings sit in the right-hand column:

- **Photo album closes on**: after this date, families can no longer see this camp's photos. Leave it empty to keep the album open.
- **Email parents when their child is marked absent**: on by default. See *Attendance and check-in* below.

### Build the daily schedule

The schedule lives inside each camp, so families see it on the **Schedule** page.

1. Open the camp and scroll to **Schedule**.
2. Click **Add Day**. Type the **Day** number (Day 1 is the first day of camp) and an optional **Theme**, like "Welcome day".
3. Inside the day, click **Add Activity** for each item. Give a **Start** time, an optional **End** time, the **Activity** and the **Place**.
4. Repeat for each day, then click **Save**.

![A camp's schedule: Day 1 with its theme and activities](/api/guide-images/admin-schedule.webp)

Times use the 24-hour clock: write `09:00` or `15:30`, not "3:30 pm".

**Daily hours.** Each camp also has **Starts each day at** and **Ends each day at** (09:00 and 13:00 to begin with). They show on the home page, sign-up, tickets and the calendar, and a day with no activities yet shows as one block for those hours.

**The calendar families see.** The **Schedule** page shows every camp on a calendar that opens on the first camp day, with one button per camp (for summer 2027, one per weekly theme). Families pick a week to see it day by day, and can press **Add to Google Calendar** so their own calendar follows any change you make here.

**Showing CRFS's own Google Calendar.** To put CRFS's other events (from its Google Calendar) on the same calendar, open the calendar's **Settings** in Google Calendar, make it public, copy **Public address in iCal format** from **Integrate calendar**, and paste it into **Contact and donations → Schedule calendar**. They appear in grey within about 10 minutes. To put the camp schedule into CRFS's Google Calendar instead, press **Add to Google Calendar** on the Schedule page while signed in to that Google account.

**Tip: reusing a schedule.** Days are counted from the start of camp, not by date, so a copied camp's schedule still lines up. **Copy to next year** on the season copies every camp at once; to copy just one camp, use **Duplicate** from the menu at the top right of the camp, then change its season and dates.

## Sign-ups and payments

Families sign up on the site and pay by e-transfer. Your job is to set the waiver and payment details once, then mark each sign-up **Paid** when the money arrives.

### What families go through

1. A parent signs in and taps **Sign up**.
2. On one form, they add all their children. For each child they pick the weeks and fill in allergies, medical notes, support needs, and photo and video consent. Children they signed up before are already listed.
3. They fill in their own details and one emergency contact, and type their name once to sign the waiver for everyone on the form.
4. They get a **ticket** for each child and week, by email and on the site. Each ticket has its own code and a QR code for drop-off.
5. The site and the email tell them how much to send in total, where to send it, and which **reference code** to put in the e-transfer message.

![What parents see when they sign up: each child, with the weeks that fit their age, the price and the spots left](/api/guide-images/phone-signup.webp)

One sign-up is one child in one camp, so two children for two weeks each make four sign-ups. When they were sent on one form, they share one payment reference that starts with **PAY-**. A family who signs up one child for one week uses the ticket's own code, which starts with **CRFS-**.

### Set the waiver and payment details

Do this before sign-up opens.

1. Open **Sign-ups → Sign-up settings**.
2. Paste the waiver into **Waiver text**. Leave a blank line between paragraphs. Switch the language at the top to add the Chinese version.
3. Change **Waiver version** whenever the wording changes, for example from `2027-v1` to `2027-v2`. Each sign-up remembers which version the parent agreed to.
4. Put the e-transfer address in **Payment email**. Until it's filled in, tickets say payment details are coming soon.
5. Use **Payment note** for anything else, such as the payment deadline or the security answer.
6. Click **Save**.

![Sign-up settings: waiver version, waiver text, payment email and payment note](/api/guide-images/admin-signup-settings.webp)

### Mark a sign-up as paid

The home page shows how many sign-ups are waiting for an e-transfer. When one comes in:

1. Open **Sign-ups** (or click the waiting number on the home page).
2. Type the parent's name, the child's name, an email or the reference code into the search box.
3. Press **Mark paid** next to the sign-up, then **Yes, paid**. If the family is paying for several sign-ups together, it shows the total and how many it covers, and one press marks them all.

![Sign-ups with Mark paid in the list, search by name, email or ticket, and one-click filters](/api/guide-images/admin-registrations.webp)

The family gets a "Payment received" email in their language right away, and the date paid is filled in for you. It only sends once.

The buttons above the list filter it in one click: **Waiting for payment**, **Paid**, **Cancelled**, and one for each camp. On a phone, each sign-up shows as a card.

You can also open a sign-up: the box at the top says how much to expect and the reference code, with the same **Mark paid** button. For a family paying for several together, the box lists every child and week in the payment. To mark only one of them, for example when just part of the money came, change its **Status** to **Paid** and click **Save**.

![One sign-up: what payment to look for, and Mark paid](/api/guide-images/admin-registration.webp)

Parents can cancel a sign-up themselves from their ticket, under **Can't make it?**. If they had already paid, the camp inbox gets an email and the home page counts it under **refunds to send**. Send the money back by e-transfer, then open the sign-up and press **Mark refunded**. To cancel a sign-up yourself, open it, set **Status** to **Cancelled** and click **Save**. The spot opens up again, and leaders are warned not to check that child in. Use **Staff notes** for anything private, like "paid $50 of $120, rest coming Friday".

### Delete a family's data

If a parent asks you to delete their information, open them under **Website & people → People** and use **Delete this family's data** on the right. It lists what goes: their children, sign-ups, attendance marks and stars. To delete just one child, open the child under **Sign-ups → Children**. This can't be undone. Camp photos aren't linked to children, so look for any that show the child under **Photos** and delete those too.

### Where to find family details

| You want | Open |
| --- | --- |
| Everything about one camp's children, in a spreadsheet | **Download list** on the camp's card on the home page |
| A child's allergies, medical notes, emergency contact | Sign-ups → Children |
| Who signed up for which camp, consent, waiver signature | Sign-ups → Sign-ups |
| The parent's email and phone | Website & people → People |

Leaders see the same essentials (allergies, consent and emergency contact) on the roll call, for their own camps only, and can download their camps' lists too.

## Posting updates

Updates are short news posts, like "Bring a swimsuit on Thursday" or "Pickup is at 3:30 today". They appear on the **Schedule** page and on each family's ticket, and you can email them to families too.

1. Click **Post an update** on the home page (or open **Camps → Updates** and click **Create New**).
2. Write a **Title** and the **Body**. Leave a blank line between paragraphs. Switch **Writing in** at the top right to add a Chinese version.
3. Choose the **Season**. Under **Camps**, pick the camps it's for, or leave it empty to post it to every camp that season.
4. Tick **Important** for anything urgent. It's highlighted on the site, and the email subject says it's important.
5. To email it too, tick **Email these families when I save**. Underneath, it says how many families it reaches and how many read Chinese. Each family gets it in their own language.
6. Press **Send a test to me first** to see the email in your own inbox.
7. Click **Save**. If it's going to email families, it asks once: **Email 23 families now?** Press **Save and send**, or **Save without emailing**.

![Posting an update: who it reaches, Send a test to me first, and the question before it sends](/api/guide-images/admin-update-new.webp)

Saving never emails anyone unless that box is ticked. Afterwards, **Emailed at** and **Families emailed** show when it went and to how many families. Fixing a typo later updates the site but won't send the email again.

## Photos and albums

Each camp has a private photo album. Only families with a child in that camp, plus staff, can see it. Photos are grouped by camp day automatically.

**Before you upload, check consent.** Some parents say no to photos. The **Add photos** box and the album page list any campers without photo consent, and the roll call marks them too. Leave those children out of every photo you share.

### Add photos in the admin area (easiest)

1. Press **Add photos** on the admin home page, or open **Camps → Photos**.
2. In the **Add photos** box at the top, choose the **Camp**. The box lists any children in that camp who said no to photos.
3. Add a caption if you like (it goes on every photo in this batch), then tick **Everyone in these photos has photo consent**.
4. Drag the photos onto the box, or press **Choose photos** and pick as many as you like. On a phone this opens your photo library.
5. A bar shows how far it's got. When it says the photos are added, they're in the list below and in the camp's album. If some fail, choose those again.

![The Add photos box: choose the camp, see who said no to photos, tick consent, then drop in or choose many photos](/api/guide-images/admin-photos.webp)

Photos are resized and their location data is removed before they're uploaded. Leaders see only the camps they lead.

### At camp: from the album on the site

Leaders can also add photos straight from a camp's album on the site, which is handy on a phone at camp: go to **My account → Camp photos**, open the album, and follow the same steps.

![A leader's view of a camp album: the no-consent list, the consent box and Choose photos, then photos grouped by day](/api/guide-images/phone-photos.webp)

### Hide or delete a photo

Open **Camps → Photos**. The list shows which photos are hidden from families.

- **Hide a photo**: open it and tick **Hide from families**. Use this for a photo that shouldn't be shared after all. Staff still see it.
- **Delete a photo**: open it and choose **Delete** from the menu at the top right.

### Closing an album

Set **Photo album closes on** in the camp's settings (see *Setting up a summer*). After that date, families see a note that the album has closed, so remind them to save their favourites. Staff can still see the photos and delete them under **Photos**. Nothing is deleted automatically.

### Public pictures are different

The camp poster and performer photos are public, so they go in **Website & people → Pictures**, not Photos. Every picture needs a **Description (for screen readers)**, like "Kids dancing on stage at the 2026 showcase".

## Attendance and check-in

**Parents sign in and out on paper.** Every day, a parent or guardian writes the time, prints their name and signs a paper sheet when they drop off and pick up their child. The signature proves an adult was really there; the site can't replace it. Keep the signed sheets.

On top of that, leaders take a quick headcount on their phones, so everyone can see who's here. There are two ways: scan each child's ticket at drop-off, or tap through the roll call. Both save to the same place.

### Print the paper sign-in sheet

1. Open the roll call (**My account → Take attendance**, then the camp).
2. Tap **Print the paper sign-in sheet**. Choose **This day** or **Every day** (one page per camp day), then **Print**.
3. Keep the sheet at the front desk. It lists each child, with columns for the drop-off time, the parent's printed name and signature, the same for pick-up, and a box for staff initials. Headings are in English and Chinese, and there are spare lines for a child added on the day. Only names are printed: no allergies or phone numbers, since every family walks past it.

### Enter the signed sheet

After pick-up (or the next morning), copy the sheet into the site so it's searchable and can go into Google Sheets:

1. On the roll call, tap **Enter the signed sheet**. Pick the day with the tabs at the top.
2. For each child, type the drop-off time and who signed, and the pick-up time and who signed. The parent's name is offered as a suggestion.
3. Tap **Save**. A child with a drop-off or pick-up entry is marked **Here** on the roll call (a **Late** mark stays late), and the times show under their name.

At the bottom of the roll call, **Download paper sign-in records (spreadsheet)** gives one row per child per day with these times and names. To put it in Google Sheets, open a sheet and choose **File → Import → Upload**. File the paper sheets too: they are the signed record.

### Check in at drop-off with the QR code

1. The parent shows the QR code on their ticket (on their phone or printed).
2. The leader scans it with the phone camera and opens the link. Sign in first if asked, then scan again.
3. Make sure the parent has also signed the paper sheet, then tap **Check in: here**, or **Here, but late**.

![A family's ticket: payment details with the reference code, and the QR code to show at drop-off](/api/guide-images/phone-ticket.webp)

The check-in page also warns the leader if the sign-up was cancelled (don't check that child in; talk to an organizer) or if payment hasn't been marked as received yet.

### Take the roll call

1. On the site, go to **My account → Take attendance** and choose the camp.
2. Today's camp day opens. Tap **Here**, **Late** or **Absent** for each child. Use the day tabs at the top to look at another day.
3. Tap **Details** on a child to see allergies, medical notes, support needs, the parent's phone and the emergency contact. Children without photo or video consent are marked **No photos** or **No video**.

![The roll call on a phone: day tabs, the running count, Here / Late / Absent buttons, and allergy and consent tags](/api/guide-images/phone-rollcall.webp)

The top of the list counts who's here, late, absent and not yet marked. Marks made by other leaders show up every 15 seconds.

**No signal?** Keep tapping. The roll call saves the marks on the phone and sends them when the connection comes back. It shows how many are waiting. If you've been signed out, the marks also stay on the phone: tap **Sign in**, then come back to the roll call and they're sent.

### Absence emails

- **To parents:** when a child is marked absent, their parent gets an email 10 minutes later, asking them to call the camp if it's a surprise. The wait lets a leader fix a wrong tap first. Each family gets at most one per child per day. To turn this off for a camp, untick **Email parents when their child is marked absent** in the camp's settings.
- **To leaders:** tap **Email absence summary to leaders** at the bottom of the roll call. Every leader of the camp and the camp inbox get a list of who is absent, with parent phone numbers.

### Download attendance

At the bottom of the roll call, tap **Download the whole camp (spreadsheet)** for every day's marks in one file that opens in Excel or Google Sheets. To fix a mark, open that day on the roll call and tap the right button.

## Kids' own stars and daily unlocks

Every child signed up under a family's account has their own star: a 3D character that works like a profile picture. Parents find it under **My account → Your kids' stars**, make it with their child, and change it any time. A child's own star is private (only the family and staff see it) and is separate from the Build-A-Star contest below.

Once a star is made, **Play with (name)'s star** puts it on a concert stage. Kids walk it around with the on-screen stick, the arrow keys or by tapping where to go, jump to collect floating stars, and pick any dance. Upbeat music plays and the dances keep to its beat; the speaker button at the top right turns it off, and a phone on silent stays quiet. The songs were made for the camp, so there is nothing to license. Nothing is scored or saved. Dances you set as prizes stay locked there too until their day.

### Daily unlocks

Some items (hats, outfits, backdrops, dance moves and so on) are prizes that open on camp days, the same day for every child whether or not they came. The more days of camp, the more they collect.

1. In the admin area, open **Build-A-Star → Daily unlocks** and press **Create new**.
2. Pick the day under **Unlocks on**, then the items under **Items that unlock**.
3. Optionally write a **Message for parents**, like "Today we learned our first dance!" (switch **Writing in** to 中文 to add the Chinese).
4. Save.

Items you don't put on any day can be used from the start. Body, skin and hair are never locked. If you move an item to a later day, a child who already wears it keeps it.

### The daily report

On each camp day, parents see a short report on their child's star page: whether the child was marked present, the day's schedule from the camp, your message for that day, the items that unlocked, and how many new photos are in the album. Parents can step back through earlier camp days. Nothing extra to do: it comes from the schedule, roll call, photos and daily unlocks you already keep up to date.

## Build-A-Star contest

Build-A-Star lets kids design their own 3D star character, get a name and short story for it, and enter it in a contest. Families then vote for their favourites. A parent must be signed in for a child to play.

A contest runs in four stages. You set the dates once; the site moves through them by itself.

| Stage | What families see | What you do |
| --- | --- | --- |
| 1. Entries open | Kids build stars and enter them | Approve entries as they arrive |
| 2. Entries closed | "Stars are being checked before voting opens" | Finish approving |
| 3. Voting open | Families vote on approved stars | Nothing |
| 4. Results | "Winners coming soon", then the winners | Check the votes, then tick **Show the winners** |

### Set up a contest

1. Open **Build-A-Star → Contests** and click **Create New**.
2. Give it a **Name** and **Year**, and an optional **Theme**, like "Stars of the ocean". The theme is shown to kids and used for the stories.
3. Set **Entries open** and **Entries close** (date and time).
4. Set **Voting opens** and **Voting closes**.
5. Set **Stories per family**: how many star stories one family can make (10 if left empty). This keeps the cost of AI story writing low.
6. Set **Votes per family**: how many votes each family gets (3 if left empty). They can't vote twice for the same star or for their own.
7. Click **Save**.

![A contest: theme, entry and voting dates, story and vote limits, and Show the winners](/api/guide-images/admin-contest.webp)

The newest contest whose entry date has started is the one kids play.

### Approve entries

Nothing a child makes is public until you approve it. The home page shows how many entries are waiting.

1. Click the waiting number on the home page (or open **Build-A-Star → Stars** and pick one marked **Waiting for approval**).
2. The card at the top shows the star's picture, name, the maker's first name, catchphrase and both stories. Make sure nothing is unkind or shares personal details, like a last name or school.
3. Press **Approve: show in the gallery**, or **Not approved** to keep it out.
4. Press **Next star waiting** to go straight to the next one, until it says you're all caught up.

![A star entry: its picture and stories, with Approve and Not approved](/api/guide-images/admin-star.webp)

You can fix a small problem yourself first, such as removing a last name from **Made by** in the fields below the card, then click **Save**. Use **Moderator note** for a private reason; families don't see it. Only the star's name, story, picture and the child's first name or nickname are ever shown publicly.

The star's picture is saved the first time anyone opens it, so families' phones show the gallery quickly instead of drawing every star in 3D. **Picture saved** in the right-hand column shows when that happened.

### Publish the winners

Vote counts stay hidden while voting is open.

1. After voting closes, open **Build-A-Star → Stars** and sort by **Votes** to check the results.
2. Open the contest and tick **Show the winners**.
3. Click **Save**. The Build-A-Star page now shows the winners. Stars with the same number of votes share a place.

## Performers, videos, donations and contact

### Performance team

The performance team appears on the home page (the first four) and on the **Watch** page.

1. Open **Website & people → Performance team** and click **Create New**.
2. Add their **Name**, **Role** (dancer, singer, actor, musician or director), a short **About** (up to 400 characters) and the **Photo** (upload it right there, with a description for screen readers).
3. Set **Order**: lower numbers come first.
4. Keep **Show on the site** ticked. Untick it to hide someone without deleting them, for example between years.
5. Click **Save**.

### Videos

Videos live on YouTube; the site plays them in place.

1. Upload the video to YouTube and turn on captions there, so everyone can follow along.
2. Open **Website & people → Videos** and click **Create New**.
3. Give it a **Title** and paste the **YouTube link**, like `https://youtu.be/...`.
4. Pick the **Kind**: Trailer, Music video or Behind the scenes.
5. Tick **Feature on the home page** to show it on the home page. If several are featured, the one with the lowest **Order** wins.
6. Click **Save**. It appears on the **Watch** page.

### Donations and contact details

Open **Website & people → Contact and donations**.

- **Contact**: the camp email, general email, phone and website shown on the **Contact** page and in emails to families.
- **Donate**: fill in any of these, and the **Donate** page shows only what's filled in.
  - **CRFS donation page URL** adds a "Give online" card with a "Donate on the CRFS website" button and the note "Tax receipts are issued for donations of $20 or more."
  - **E-transfer email** is shown publicly for donations, so use an address you're happy to publish.
  - **Cash or cheque note** explains how to give by cash or cheque.

Click **Save** after any change.

### Sponsor page

The public **Sponsor** page (linked in the footer and from the Donate page) has two parts you edit:

1. **Website & people → Sponsor page**: a short **Intro** and the **Things to sponsor** (film equipment, team outfits, food and so on). Each one has a **Title**, **What it pays for**, an optional **Price or goal** (for example "$40 dresses one camper") and up to 6 **Photos**; the first photo is shown big. Drag rows to change the order. Use **Writing in** to add the Chinese. Each card gets a "Sponsor this" button that opens an email to the camp email.
2. **Website & people → Camp sponsors**: the official sponsors, shown with their logos. Add the **Name**, the **Logo** (a PNG with a clear background looks best), an optional **Website** (the logo links there) and **What they gave**. Untick **Show on the site** to keep a sponsor for next year without showing them.

## Quick reference

### Each summer, in order

- [ ] Press **Copy to next year** on last summer's season (or create the season and camps from scratch)
- [ ] Check each camp: dates, ages, capacity, price, location, leaders, schedule
- [ ] Set the season's sign-up open and close dates
- [ ] Check the waiver text, waiver version and payment email in Sign-up settings
- [ ] Make new helpers leaders and add them to their camps
- [ ] Publish the season
- [ ] Mark sign-ups paid as e-transfers arrive
- [ ] Set up the Build-A-Star contest dates
- [ ] Before camp: print the paper sign-in sheets for every day
- [ ] During camp: parents sign the paper sheet, roll call each day, enter the signed sheet, post updates, add photos
- [ ] After camp: set each album's closing date, publish Build-A-Star winners, archive the season

### Something's not right

| Problem | Fix |
| --- | --- |
| A helper can't open the admin area | Their role is still Parent. Change it under People. |
| A leader can't see their camp on the roll call | Add them under Leaders in that camp's settings. |
| Nobody can sign up | The season is still a draft, or today is outside the sign-up dates. |
| A camp shows as Full | It reached its capacity. Raise Capacity, or cancel a sign-up to free a spot. |
| A child was turned away for age | Their age on the first day is outside the camp's min or max age. |
| Tickets say payment details are coming | Payment email is empty in Sign-up settings. |
| A schedule time won't save | Use the 24-hour clock, like 15:30. |
| A photo won't save | Tick the photo consent box. |
| The sign-in link doesn't work | It expired after 15 minutes or was already used. Ask for a new one. |
| A star isn't in the gallery | It still needs approving under Build-A-Star → Stars. |
| The Chinese page shows English | The Chinese version of that field is empty. Switch **Writing in** to 简体中文 in the admin area and fill it in. |
| An update emailed nobody | **Email these families when I save** wasn't ticked, or no one has signed up for those camps yet. |

Still stuck? Contact the person who runs the website for CRFS.
