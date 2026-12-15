package com.mysticarsenal.gem;

import net.minecraft.ChatFormatting;
import net.minecraft.network.chat.Component;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.TooltipFlag;
import net.minecraft.world.level.Level;

import javax.annotation.Nullable;
import java.util.List;

public class GemItem extends Item {
    public final GemType type;

    public GemItem(GemType type, Properties props) {
        super(props);
        this.type = type;
    }

    @Override
    public void appendHoverText(ItemStack stack, @Nullable Level level, List<Component> tooltip, TooltipFlag flag) {
        tooltip.add(Component.translatable("gem.mysticarsenal." + type.id + ".desc").withStyle(type.color));
        tooltip.add(Component.translatable("tooltip.mysticarsenal.gem_howto").withStyle(ChatFormatting.GRAY));
    }
}
