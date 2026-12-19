import { MapPin } from 'lucide-react';
import type { IndianMunicipalityType } from '../utils/indiaGeo';
import {
  INDIA_MUNICIPALITY_TYPES,
  INDIA_STATES_AND_UTS,
  findStateUtByName,
  isValidIndianPinCode,
} from '../utils/indiaGeo';

export interface IndiaLocationValue {
  stateUt: string;
  district: string;
  cityTown: string;
  municipalityType: IndianMunicipalityType | '';
  areaWard: string;
  pinCode: string;
  houseNumber: string;
  locationAddress: string;
  landmark: string;
}

const inputCls =
  'mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-[#0F172A] transition-colors focus:border-[var(--ct-accent)] focus:outline-none dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)] dark:text-slate-100 dark:focus:border-[var(--ct-accent)]';

export function IndiaLocationSelector({
  value,
  onChange,
  onCenterStateMap,
  showHouseAndStreet = true,
  errors,
}: {
  value: IndiaLocationValue;
  onChange: (next: IndiaLocationValue) => void;
  onCenterStateMap?: (center: { lat: number; lng: number; zoom: number }) => void;
  showHouseAndStreet?: boolean;
  errors?: {
    areaWard?: string;
    pinCode?: string;
    locationAddress?: string;
  };
}) {
  const matchedState = findStateUtByName(value.stateUt);
  const districtOptions = matchedState?.sampleDistricts ?? [];
  const matchedDistrict = districtOptions.find(
    (d) => d.name.toLowerCase() === value.district.trim().toLowerCase()
  );
  const cityOptions = matchedDistrict?.cities ?? [];
  const matchedCity = cityOptions.find(
    (c) => c.name.toLowerCase() === value.cityTown.trim().toLowerCase()
  );
  const sampleWards = matchedCity?.sampleWards ?? [];

  const pinTrimmed = value.pinCode.trim();
  const pinInvalid = pinTrimmed.length > 0 && !isValidIndianPinCode(pinTrimmed);

  return (
    <div className="space-y-4 rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] p-4 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
          <MapPin className="h-3.5 w-3.5" />
          <span>India Administrative Location (Country: India)</span>
        </div>
        <span className="text-[11px] text-[#475569] dark:text-slate-400">
          All 28 States &amp; 8 UTs · Free-text entry supported for every town &amp; ward
        </span>
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2">
        {/* State / UT */}
        <div>
          <label className="block text-xs font-medium text-[#111827] dark:text-slate-200">
            State / Union Territory <span className="text-red-600 dark:text-red-400">*</span>
          </label>
          <select
            value={value.stateUt}
            onChange={(e) => {
              const nextState = e.target.value;
              const stateObj = findStateUtByName(nextState);
              onChange({
                ...value,
                stateUt: nextState,
                district: '',
                cityTown: '',
              });
              if (stateObj && onCenterStateMap) {
                onCenterStateMap({ ...stateObj.center, zoom: stateObj.zoom });
              }
            }}
            className={inputCls}
          >
            <option value="">Select State / UT</option>
            {INDIA_STATES_AND_UTS.map((st) => (
              <option key={st.code} value={st.name}>
                {st.name} ({st.nameHi})
              </option>
            ))}
          </select>
        </div>

        {/* PIN Code */}
        <div>
          <label className="block text-xs font-medium text-[#111827] dark:text-slate-200">
            6-Digit Indian PIN Code <span className="text-red-600 dark:text-red-400">*</span>
          </label>
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={value.pinCode}
            onChange={(e) => {
              const digitsOnly = e.target.value.replace(/[^0-9]/g, '').slice(0, 6);
              onChange({ ...value, pinCode: digitsOnly });
            }}
            placeholder="e.g. 110005, 560034, 400050"
            className={`${inputCls} font-mono`}
          />
          {pinInvalid && (
            <p className="mt-1 text-[11px] font-medium text-red-600 dark:text-red-400">
              Enter a valid 6-digit Indian PIN code starting with 1–9.
            </p>
          )}
          {errors?.pinCode && !pinInvalid && (
            <p className="mt-1 text-[11px] font-medium text-red-600 dark:text-red-400">
              {errors.pinCode}
            </p>
          )}
        </div>

        {/* District */}
        <div>
          <label className="block text-xs font-medium text-[#111827] dark:text-slate-200">
            District
          </label>
          <input
            type="text"
            list="india-district-suggestions"
            value={value.district}
            onChange={(e) => onChange({ ...value, district: e.target.value })}
            placeholder="e.g. Central Delhi, Bengaluru Urban, Pune"
            className={inputCls}
          />
          <datalist id="india-district-suggestions">
            {districtOptions.map((d) => (
              <option key={d.name} value={d.name} />
            ))}
          </datalist>
        </div>

        {/* City / Town / ULB */}
        <div>
          <label className="block text-xs font-medium text-[#111827] dark:text-slate-200">
            City / Town / Urban Local Body
          </label>
          <input
            type="text"
            list="india-city-suggestions"
            value={value.cityTown}
            onChange={(e) => {
              const nextCity = e.target.value;
              const autoCity = cityOptions.find(
                (c) => c.name.toLowerCase() === nextCity.trim().toLowerCase()
              );
              onChange({
                ...value,
                cityTown: nextCity,
                municipalityType: autoCity?.municipalityType ?? value.municipalityType,
              });
            }}
            placeholder="e.g. Bengaluru (BBMP), Mumbai (BMC), Jaipur"
            className={inputCls}
          />
          <datalist id="india-city-suggestions">
            {cityOptions.map((c) => (
              <option key={c.name} value={c.name} />
            ))}
          </datalist>
        </div>

        {/* Municipality Type */}
        <div>
          <label className="block text-xs font-medium text-[#111827] dark:text-slate-200">
            Municipality / ULB Type
          </label>
          <select
            value={value.municipalityType}
            onChange={(e) =>
              onChange({
                ...value,
                municipalityType: e.target.value as IndianMunicipalityType | '',
              })
            }
            className={inputCls}
          >
            <option value="">Select ULB Type</option>
            {INDIA_MUNICIPALITY_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        {/* Ward / Locality */}
        <div>
          <label className="block text-xs font-medium text-[#111827] dark:text-slate-200">
            Ward Number / Zone / Locality <span className="text-red-600 dark:text-red-400">*</span>
          </label>
          <input
            type="text"
            list="india-ward-suggestions"
            value={value.areaWard}
            onChange={(e) => onChange({ ...value, areaWard: e.target.value })}
            placeholder="e.g. Ward 151 — Koramangala, Sector 18"
            className={inputCls}
          />
          <datalist id="india-ward-suggestions">
            {sampleWards.map((w) => (
              <option key={w} value={w} />
            ))}
          </datalist>
          {errors?.areaWard && (
            <p className="mt-1 text-[11px] font-medium text-red-600 dark:text-red-400">
              {errors.areaWard}
            </p>
          )}
        </div>
      </div>

      {showHouseAndStreet && (
        <div className="grid gap-3.5 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-medium text-[#111827] dark:text-slate-200">
              House / Plot / Pole No. (Optional)
            </label>
            <input
              type="text"
              value={value.houseNumber}
              onChange={(e) => onChange({ ...value, houseNumber: e.target.value })}
              placeholder="e.g. Plot 14 / Pole #22"
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#111827] dark:text-slate-200">
              Street / Road / Mohalla <span className="text-red-600 dark:text-red-400">*</span>
            </label>
            <input
              type="text"
              value={value.locationAddress}
              onChange={(e) => onChange({ ...value, locationAddress: e.target.value })}
              placeholder="e.g. 80 Feet Road, 4th Block"
              className={inputCls}
            />
            {errors?.locationAddress && (
              <p className="mt-1 text-[11px] font-medium text-red-600 dark:text-red-400">
                {errors.locationAddress}
              </p>
            )}
          </div>
          <div>
            <label className="block text-xs font-medium text-[#111827] dark:text-slate-200">
              Nearest Landmark (Recommended)
            </label>
            <input
              type="text"
              value={value.landmark}
              onChange={(e) => onChange({ ...value, landmark: e.target.value })}
              placeholder="e.g. Opposite Metro Gate 2"
              className={inputCls}
            />
          </div>
        </div>
      )}
    </div>
  );
}
