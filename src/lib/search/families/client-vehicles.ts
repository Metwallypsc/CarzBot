import vehicleNamesData from './vehicle-names.json';

export type ClientVehicleName = { brand: string; model: string };

const CLIENT_VEHICLE_NAMES = vehicleNamesData as ClientVehicleName[];

export function clientVehicleNames(): ClientVehicleName[] {
  return CLIENT_VEHICLE_NAMES;
}
