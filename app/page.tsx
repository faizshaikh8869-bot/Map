import { PetrolPumpFinder } from "../Components/PetrolPumpFinder";

export default function Home() {
  return (
    <PetrolPumpFinder
      apiKey={process.env.GOOGLE_MAPS_API_KEY}
    />
  );
}
