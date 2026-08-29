"""
Realm Forge — ComfyUI image generation client.
"""

import random
import time

import httpx

from core.config import settings


CHECKPOINT = "sd_xl_base_1.0.safetensors"


def check_comfyui_connection() -> bool:
    try:
        response = httpx.get(
            f"{settings.COMFYUI_URL}/system_stats",
            timeout=5.0,
        )
        return response.status_code == 200
    except Exception:
        return False


def build_workflow(
    prompt: str,
    negative_prompt: str = "",
    width: int = 512,
    height: int = 512,
):
    seed = random.randint(0, 2**32 - 1)

    return {
        "1": {
            "class_type": "CheckpointLoaderSimple",
            "inputs": {
                "ckpt_name": CHECKPOINT,
            },
        },
        "2": {
            "class_type": "CLIPTextEncode",
            "inputs": {
                "text": prompt,
                "clip": ["1", 1],
            },
        },
        "3": {
            "class_type": "CLIPTextEncode",
            "inputs": {
                "text": negative_prompt,
                "clip": ["1", 1],
            },
        },
        "4": {
            "class_type": "EmptyLatentImage",
            "inputs": {
                "width": width,
                "height": height,
                "batch_size": 1,
            },
        },
        "5": {
            "class_type": "KSampler",
            "inputs": {
                "seed": seed,
                "steps": 12,
                "cfg": 7.0,
                "sampler_name": "euler",
                "scheduler": "normal",
                "denoise": 1.0,
                "model": ["1", 0],
                "positive": ["2", 0],
                "negative": ["3", 0],
                "latent_image": ["4", 0],
            },
        },
        "6": {
            "class_type": "VAEDecode",
            "inputs": {
                "samples": ["5", 0],
                "vae": ["1", 2],
            },
        },
        "7": {
            "class_type": "SaveImage",
            "inputs": {
                "filename_prefix": "realmforge",
                "images": ["6", 0],
            },
        },
    }


def generate_image(
    prompt: str,
    negative_prompt: str = "",
    width: int = 512,
    height: int = 512,
):
    workflow = build_workflow(
        prompt=prompt,
        negative_prompt=negative_prompt,
        width=width,
        height=height,
    )

    with httpx.Client(timeout=30.0) as client:
        response = client.post(
            f"{settings.COMFYUI_URL}/prompt",
            json={"prompt": workflow},
        )
        response.raise_for_status()

        prompt_id = response.json()["prompt_id"]

    deadline = time.time() + 1800

    while time.time() < deadline:
        with httpx.Client(timeout=15.0) as client:
            response = client.get(
                f"{settings.COMFYUI_URL}/history/{prompt_id}"
            )
            response.raise_for_status()
            history = response.json()

        if prompt_id in history:
            outputs = history[prompt_id].get("outputs", {})

            for output in outputs.values():
                images = output.get("images", [])

                if images:
                    image = images[0]

                    filename = image["filename"]
                    subfolder = image.get("subfolder", "")
                    image_type = image.get("type", "output")

                    with httpx.Client(timeout=120.0) as client:
                        image_response = client.get(
                            f"{settings.COMFYUI_URL}/view",
                            params={
                                "filename": filename,
                                "subfolder": subfolder,
                                "type": image_type,
                            },
                        )
                        image_response.raise_for_status()

                    return {
                        "data": image_response.content,
                        "filename": filename,
                        "content_type": image_response.headers.get(
                            "content-type",
                            "image/png",
                        ),
                        "prompt_id": prompt_id,
                    }

        time.sleep(2)

    raise TimeoutError(
        "ComfyUI did not finish generation within 30 minutes"
    )
