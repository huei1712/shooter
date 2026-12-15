package com.mysticarsenal.client;

import com.mysticarsenal.MysticArsenal;
import com.mysticarsenal.entity.IceArrowEntity;
import net.minecraft.client.renderer.entity.ArrowRenderer;
import net.minecraft.client.renderer.entity.EntityRendererProvider;
import net.minecraft.resources.ResourceLocation;

public class IceArrowRenderer extends ArrowRenderer<IceArrowEntity> {
    private static final ResourceLocation TEX = new ResourceLocation(MysticArsenal.MODID, "textures/entity/ice_arrow.png");

    public IceArrowRenderer(EntityRendererProvider.Context ctx) {
        super(ctx);
    }

    @Override
    public ResourceLocation getTextureLocation(IceArrowEntity arrow) {
        return TEX;
    }
}
