const navItems = [
  { title: "Home", href: "/" },
  { title: "Products", href: "/products" },
  { title: "VIP Bloom Club", href: "/vip-membership" },
  { title: "About", href: "/about" },
  { title: "Contact", href: "/contact" },
];

export const accountLink = { title: "My Account", href: "/account" };

export const footerLinks = [
  ...navItems,
  accountLink,
  { title: "Track Order", href: "/track-order" },
  { title: "Delivery & Returns", href: "/delivery-returns" },
];

export default navItems;
