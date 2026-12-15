package com.mysticarsenal.armor;

import com.mysticarsenal.Element;
import net.minecraft.ChatFormatting;
import net.minecraft.network.chat.Component;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ArmorItem;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.TooltipFlag;
import net.minecraft.world.level.Level;

import javax.annotation.Nullable;
import java.util.List;

/** Giap nguyen to. Mac du 4 mon de kich hoat hieu ung bo (xem ArmorEvents). */
public class ElementArmorItem extends ArmorItem {
    private final Element element;

    public ElementArmorItem(ModArmorMaterials material, Type type, Element element, Properties props) {
        super(material, type, props);
        this.element = element;
    }

    public Element element() {
        return element;
    }

    /** Nguoi choi co mac du bo giap cua he nay khong. */
    public static boolean hasFullSet(Player player, Element element) {
        for (EquipmentSlot slot : new EquipmentSlot[]{EquipmentSlot.HEAD, EquipmentSlot.CHEST, EquipmentSlot.LEGS, EquipmentSlot.FEET}) {
            if (!(player.getItemBySlot(slot).getItem() instanceof ElementArmorItem a) || a.element != element) return false;
        }
        return true;
    }

    @Override
    public void appendHoverText(ItemStack stack, @Nullable Level level, List<Component> tooltip, TooltipFlag flag) {
        tooltip.add(Component.translatable("tooltip.mysticarsenal.set_bonus").withStyle(ChatFormatting.GRAY));
        tooltip.add(Component.translatable("tooltip.mysticarsenal.set." + element.getSerializedName() + ".1").withStyle(element.color()));
        tooltip.add(Component.translatable("tooltip.mysticarsenal.set." + element.getSerializedName() + ".2").withStyle(element.color()));
    }
}
