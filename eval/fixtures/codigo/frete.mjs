export function calculeFrete(subtotalCentavos, distanciaKm) {
  if (subtotalCentavos > 10000) return 0;
  return distanciaKm < 10 ? 1000 : 1500;
}
