"use client";
import {
  Tooltip,
  Text,
  MultiSelect,
  Title,
} from "complexes-next-components";
import React, { useRef, useState } from "react";
import { IoImages } from "react-icons/io5";
import useForm from "./use-form";

import Image from "next/image";
import { useRegisterStore } from "../store/registerStore";
import { useCountryCityOptions } from "../register-option";
import { useTranslation } from "react-i18next";
import { Controller } from "react-hook-form";
import { phoneLengthByCountry } from "@/app/helpers/longitud-telefono";
import { AlertFlag } from "@/app/components/alertFalg";
import { useLanguage } from "@/app/hooks/useLanguage";
import { useAlertStore } from "@/app/components/store/useAlertStore";
import { Button, InputField, SelectField } from "@/app/components/ui/form";
import { NEIGHBORHOOD, PLACE_NAME } from "../text-patterns";

export default function FormConjunto() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const {
    register,
    setValue,
    formState: { errors },
    handleSubmit,
    control,
    isPending,
  } = useForm();
  const [country, setCountry] = useState("");

  const handleIconClick = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const showAlert = useAlertStore((state) => state.showAlert);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];

    if (!file) {
      setPreview(null);
      return;
    }

    const allowedTypes = ["image/png", "image/jpeg"];

    if (!allowedTypes.includes(file.type)) {
      showAlert("Solo se permiten archivos PNG o JPG", "error");
      e.target.value = "";
      setPreview(null);
      return;
    }

    setValue("file", file, { shouldValidate: true });

    const fileUrl = URL.createObjectURL(file);
    setPreview(fileUrl);
  };
  const {
    countryOptions,
    cityOptions,
    indicativeOptions,
    PropertyOptions,
    setSelectedCountryId,
  } = useCountryCityOptions();

  const {
    setCityConjunto,
    setCountryConjunto,
    setNameConjunto,
    setNitConjunto,
    setAddressConjunto,
    setNeigBoorConjunto,
  } = useRegisterStore();

  const { t } = useTranslation();
  const { language } = useLanguage();

  const [maxLengthCellphone, setMaxLengthCellphone] = useState<
    number | undefined
  >(undefined);
  const selectedOption = countryOptions.find((opt) => opt.value === country);

  return (
    <div
      key={language}
      className="w-full bg-white rounded-xl shadow-lg border border-gray-200 mt-2 overflow-hidden"
    >
      <div className="w-full flex items-center justify-between bg-gradient-to-r from-cyan-800 to-cyan-600 p-4">
        <Title
          as="h3"
          colVariant="on"
          size="sm"
          font="semi"
          tKey={t("informacionUnidad")}
        >
          Información de unidad residencial
        </Title>
      </div>
      <hr />
      <form onSubmit={handleSubmit} className="flex flex-col w-full p-6 md:p-8">
        <section className="w-full flex flex-col md:flex-row gap-8">
          <div className="w-full md:w-[48%] space-y-3">
            <div>
              <InputField
                tKeyHelpText={t("nombreUnidad")}
                tKeyPlaceholder={t("nombreUnidad")}
                placeholder="Nombre unidad residencial"
                helpText="Nombre unidad residencial"
                sizeHelp="xs"
                inputSize="md"
                rounded="md"
                regexType="custom"
                customRegex={PLACE_NAME}
                type="text"
                {...register("name")}
                onChange={(e) => {
                  setValue("name", e.target.value, { shouldValidate: true });
                  setNameConjunto(e.target.value);
                }}
                // La clave traducida dice "requerido": solo vale para ese
                // error; con un carácter no permitido se ve el de yup.
                tKeyError={
                  errors.name?.type === "required"
                    ? t("nombreunidadRequerido")
                    : undefined
                }
                hasError={!!errors.name}
                errorMessage={errors.name?.message}
              />
              <div className="mt-2">
                <Controller
                  name="typeProperty"
                  control={control}
                  render={({ field }) => (
                    <MultiSelect
                      tKeyHelpText={t("tipoPropiedad")}
                      tKeyDefaultOption={t("tipoPropiedad")}
                      tkeySearch={t("buscarNoticia")}
                      id="typeProperty"
                      regexType="letters"
                      searchable
                      defaultOption="Tipo de vivienda"
                      helpText="Tipo de propiedad"
                      sizeHelp="md"
                      options={PropertyOptions}
                      inputSize="md"
                      rounded="md"
                      disabled={false}
                      onChange={field.onChange}
                      hasError={!!errors.typeProperty}
                      errorMessage={errors.typeProperty?.message}
                      tKeyError={t("tipoPripiedadRequerido")}
                    />
                  )}
                />
              </div>
            </div>
            <InputField
              placeholder="NIT, RUT, CUIT, RFC, CNPJ, RUC, EIN , IRS"
              className="mt-2"
              helpText={t("identficacion")}
              sizeHelp="xs"
              regexType="number"
              inputSize="md"
              rounded="md"
              type="text"
              {...register("nit")}
              onChange={(e) => {
                setValue("nit", e.target.value, { shouldValidate: true });
                setNitConjunto(e.target.value);
              }}
              tKeyError={t("documentounidadRequerido")}
              hasError={!!errors.nit}
              errorMessage={errors.nit?.message}
            />
            <div className="block md:!flex gap-4 w-full">
              <div className="w-full md:w-[50%] mt-2">
                <SelectField
                  tKeyDefaultOption={t("seleccionpais")}
                  tKeyHelpText={t("seleccionpais")}
                  searchable
                  tkeySearch={t("buscarNoticia")}
                  defaultOption="Selecciona tu país"
                  helpText="Selecciona tu país"
                  sizeHelp="xs"
                  regexType="letters"
                  id="country"
                  options={countryOptions}
                  inputSize="md"
                  rounded="md"
                  prefixImage={selectedOption?.image || ""}
                  {...register("country")}
                  onChange={(e) => {
                    const newCountry = e.target.value || "";

                    setValue("country", newCountry, { shouldValidate: true });
                    setCountryConjunto(newCountry);
                    setCountry(e.target.value);
                    setValue("city", "", { shouldValidate: true });
                    setCityConjunto("");
                    setSelectedCountryId(newCountry || null);
                  }}
                  tKeyError={t("paisRequerido")}
                  hasError={!!errors.country}
                  errorMessage={errors.country?.message}
                />
              </div>
              <div className="w-full md:w-[50%] mt-2">
                <SelectField
                  id="city"
                  required
                  tKeyDefaultOption={t("seleccionaciudad")}
                  tKeyHelpText={t("seleccionaciudad")}
                  searchable
                  regexType="alphanumeric"
                  tkeySearch={t("buscarNoticia")}
                  defaultOption="Selecciona tu ciudad"
                  helpText="Selecciona tu ciudad"
                  sizeHelp="xs"
                  options={cityOptions}
                  inputSize="md"
                  rounded="md"
                  {...register("city")}
                  onChange={(e) => {
                    const selectedCity = e.target?.value || "";
                    setValue("city", selectedCity, { shouldValidate: true });
                    setCityConjunto(selectedCity);
                  }}
                  tKeyError={t("ciudadRequerido")}
                  hasError={!!errors.city}
                  errorMessage={errors.city?.message}
                />
              </div>
            </div>

            <InputField
              tKeyHelpText={t("sector")}
              tKeyPlaceholder={t("sector")}
              placeholder="Barrio o sector"
              helpText="Barrio o sector"
              sizeHelp="xs"
              regexType="custom"
              customRegex={NEIGHBORHOOD}
              inputSize="md"
              rounded="md"
              className="mt-2"
              type="text"
              {...register("neighborhood")}
              onChange={(e) => {
                setValue("neighborhood", e.target.value, {
                  shouldValidate: true,
                });
                setNeigBoorConjunto(e.target.value);
              }}
              tKeyError={
                errors.neighborhood?.type === "required"
                  ? t("sectorRequerido")
                  : undefined
              }
              hasError={!!errors.neighborhood}
              errorMessage={errors.neighborhood?.message}
            />

            <InputField
              tKeyHelpText={t("direccion")}
              tKeyPlaceholder={t("direccion")}
              placeholder="Dirección"
              helpText="Dirección"
              sizeHelp="xs"
              inputSize="md"
              rounded="md"
              className="mt-2"
              type="text"
              {...register("address")}
              onChange={(e) => {
                setValue("address", e.target.value, { shouldValidate: true });
                setAddressConjunto(e.target.value);
              }}
              tKeyError={t("direccionRequerido")}
              hasError={!!errors.address}
              errorMessage={errors.address?.message}
            />

            <div className="flex flex-col md:!flex-grow   items-center gap-3 mt-2">
              <SelectField
                tKeyDefaultOption={t("indicativo")}
                tKeyHelpText={t("indicativo")}
                defaultOption="Indicativo"
                helpText="Indicativo"
                sizeHelp="xs"
                regexType="alphanumeric"
                id="indicative"
                options={indicativeOptions}
                inputSize="md"
                rounded="md"
                {...register("indicative")}
                onChange={(e) => {
                  const selected = e.target.value;
                  setValue("indicative", selected, { shouldValidate: true });

                  const [, countryCode] = selected.split("-");
                  const maxLen =
                    phoneLengthByCountry[
                      countryCode as keyof typeof phoneLengthByCountry
                    ];

                  setMaxLengthCellphone(maxLen);
                }}
                tKeyError={t("idicativoRequerido")}
                hasError={!!errors.indicative}
                errorMessage={errors.indicative?.message}
              />

              <InputField
                required
                tKeyHelpText={t("celular")}
                tKeyPlaceholder={t("celular")}
                placeholder="Celular"
                regexType="phone"
                helpText="Celular"
                sizeHelp="xs"
                inputSize="md"
                rounded="md"
                type="number"
                {...register("cellphone")}
                onChange={(e) => {
                  let value = e.target.value.replace(/\D/g, "");
                  if (maxLengthCellphone)
                    value = value.slice(0, maxLengthCellphone);
                  setValue("cellphone", value, { shouldValidate: true });
                }}
                tKeyError={t("celularRequerido")}
                hasError={!!errors.cellphone}
                errorMessage={errors.cellphone?.message}
              />
            </div>
          </div>
          <div className="w-full md:w-[52%] flex flex-col items-center justify-center bg-gray-50 rounded-xl border border-dashed border-gray-300 p-6 transition hover:border-cyan-500">
            {!preview && (
              <>
                <IoImages
                  onClick={handleIconClick}
                  className="cursor-pointer text-gray-400 hover:text-cyan-600 transition w-24 h-24"
                />
                <div className="justify-center items-center">
                  <Text size="md" tKey={t("logoImagen")}>
                    Imagen del conjunto
                  </Text>
                  <Text colVariant="primary" size="md" tKey={t("solo")}>
                    solo archivos png - jpg
                  </Text>
                </div>
              </>
            )}

            <input
              type="file"
              accept="image/png, image/jpeg"
              ref={fileInputRef}
              className="hidden"
              onChange={handleFileChange}
            />
            {preview && (
              <div className="mt-3">
                <Image
                  src={preview}
                  width={600}
                  height={500}
                  alt="Vista previa"
                  className="w-full rounded-xl shadow-md border border-gray-200"
                />
                <div className="flex gap-6">
                  <Tooltip
                    content="Cargar otra"
                    position="right"
                    className="bg-gray-200 w-28"
                    tKey={t("cargarOtra")}
                  >
                    <IoImages
                      size={60}
                      onClick={handleIconClick}
                      className="cursor-pointer text-gray-200 hover:text-cyan-800"
                    />
                  </Tooltip>
                  <div className="justify-center items-center">
                    <Text size="md" tKey={t("logoImagen")}>
                      Imagen del conjunto
                    </Text>
                    <Text colVariant="primary" size="md" tKey={t("solo")}>
                      solo archivos png - jpg
                    </Text>
                  </div>
                </div>
              </div>
            )}
            {errors.file && (
              <Text size="xs" colVariant="danger">
                {errors.file.message}
              </Text>
            )}
          </div>
        </section>
        <Button
          colVariant="success"
          size="full"
          rounded="md"
          type="submit"
          disabled={isPending}
          className="mt-6 !py-3 text-base font-semibold shadow-md hover:shadow-lg transition-shadow"
          tKey={isPending ? t("cargando") : t("siguiente")}
        >
          {isPending ? "Registrando..." : "Registrar mi conjunto"}
        </Button>
        <AlertFlag />
      </form>
    </div>
  );
}
