# Open items for Sam (HT Part Picker rebuild)

- **Sign-in email.** Accounts use email + password for now (plus anonymous). Email codes and password reset need a
  sending domain. htpartpicker.com DNS is at Squarespace, so add Resend's DNS records there (or move DNS to Vercel)
  and we switch on email codes and reset. Google sign-in needs an OAuth client in Google Cloud console.
- **Convex team.** The new Convex project `htpartpicker` is in the `samin-amanat` team (the only team the box can see).
