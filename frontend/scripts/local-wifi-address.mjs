import { networkInterfaces } from "node:os";

export function localWifiAddress() {
  const addresses = new Set(
    Object.values(networkInterfaces())
      .flat()
      .filter(({ family, internal, address }) =>
        family === "IPv4" &&
        !internal &&
        /^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(address),
      )
      .map(({ address }) => address),
  );

  return addresses.size === 1 ? [...addresses][0] : undefined;
}
