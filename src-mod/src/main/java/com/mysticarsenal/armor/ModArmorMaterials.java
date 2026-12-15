package com.mysticarsenal.armor;

import com.mysticarsenal.ModItems;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.world.item.ArmorItem;
import net.minecraft.world.item.ArmorMaterial;
import net.minecraft.world.item.crafting.Ingredient;

import java.util.function.Supplier;

/** Vat lieu giap nguyen to: manh hon netherite mot chut. */
public enum ModArmorMaterials implements ArmorMaterial {
    INFERNO("mysticarsenal:inferno", () -> Ingredient.of(ModItems.INFERNO_CORE.get()), SoundEvents.ARMOR_EQUIP_NETHERITE),
    FROST("mysticarsenal:frost", () -> Ingredient.of(ModItems.FROST_CORE.get()), SoundEvents.ARMOR_EQUIP_DIAMOND),
    VERDANT("mysticarsenal:verdant", () -> Ingredient.of(ModItems.VERDANT_CORE.get()), SoundEvents.ARMOR_EQUIP_LEATHER);

    private final String name;
    private final Supplier<Ingredient> repair;
    private final SoundEvent sound;

    ModArmorMaterials(String name, Supplier<Ingredient> repair, SoundEvent sound) {
        this.name = name;
        this.repair = repair;
        this.sound = sound;
    }

    @Override
    public int getDurabilityForType(ArmorItem.Type type) {
        return switch (type) {
            case HELMET -> 11 * 45;
            case CHESTPLATE -> 16 * 45;
            case LEGGINGS -> 15 * 45;
            case BOOTS -> 13 * 45;
        };
    }

    @Override
    public int getDefenseForType(ArmorItem.Type type) {
        return switch (type) {
            case HELMET -> 4;
            case CHESTPLATE -> 9;
            case LEGGINGS -> 7;
            case BOOTS -> 4;
        };
    }

    @Override
    public int getEnchantmentValue() {
        return 18;
    }

    @Override
    public SoundEvent getEquipSound() {
        return sound;
    }

    @Override
    public Ingredient getRepairIngredient() {
        return repair.get();
    }

    @Override
    public String getName() {
        return name;
    }

    @Override
    public float getToughness() {
        return 4.0F;
    }

    @Override
    public float getKnockbackResistance() {
        return 0.15F;
    }
}
