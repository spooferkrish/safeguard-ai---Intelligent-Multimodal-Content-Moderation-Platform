"use client";

import { useEffect, useRef, useState } from "react";

import { imageFileSchema } from "@/lib/forms";

type PreparedImage = {
  dataUrl: string;
  width: number;
  height: number;
  name: string;
  size: number;
};
type ImageState = {
  image: PreparedImage | null;
  progress: number;
  reading: boolean;
  error: string;
};
const empty: ImageState = {
  image: null,
  progress: 0,
  reading: false,
  error: "",
};

export function useLocalImage() {
  const [state, setState] = useState<ImageState>(empty);
  const readerRef = useRef<FileReader | null>(null);
  const generation = useRef(0);

  useEffect(
    () => () => {
      generation.current++;
      readerRef.current?.abort();
    },
    [],
  );

  function clear() {
    generation.current++;
    readerRef.current?.abort();
    readerRef.current = null;
    setState(empty);
  }
  function prepare(file: File) {
    generation.current++;
    const current = generation.current;
    readerRef.current?.abort();
    const checked = imageFileSchema.safeParse(file);
    if (!checked.success) {
      setState({ ...empty, error: checked.error.issues[0].message });
      return;
    }
    setState({ ...empty, reading: true });
    const reader = new FileReader();
    readerRef.current = reader;
    reader.onprogress = (event) => {
      if (current === generation.current && event.lengthComputable)
        setState((previous) => ({
          ...previous,
          progress: Math.round((event.loaded / event.total) * 100),
        }));
    };
    reader.onerror = () => {
      if (current === generation.current)
        setState({
          ...empty,
          error:
            "The file could not be read. Choose it again or try another image.",
        });
    };
    reader.onload = async () => {
      if (typeof reader.result !== "string" || current !== generation.current)
        return;
      const dataUrl = reader.result;
      try {
        const image = new Image();
        image.src = dataUrl;
        await image.decode();
        if (!image.naturalWidth || !image.naturalHeight)
          throw new Error("Empty image.");
        if (current === generation.current)
          setState({
            image: {
              dataUrl,
              width: image.naturalWidth,
              height: image.naturalHeight,
              name: file.name,
              size: file.size,
            },
            progress: 100,
            reading: false,
            error: "",
          });
      } catch {
        if (current === generation.current)
          setState({
            ...empty,
            error:
              "This file could not be decoded as an image. Choose a valid PNG or JPEG.",
          });
      }
    };
    reader.readAsDataURL(file);
  }
  return { ...state, prepare, clear };
}
